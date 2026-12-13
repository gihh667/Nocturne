(() => {
  'use strict';

  const config = window.NOCTURNE_CONFIG || {};
  const url = String(config.supabaseUrl || '').trim().replace(/\/$/, '');
  const key = String(config.publishableKey || '').trim();
  const BUCKET = 'nocturne-media';
  const TABLE = 'nocturne_catalog';
  const store = window.NocturneStore;
  const statusNode = document.querySelector('#catalogCloudStatus');
  const migrateButton = document.querySelector('#migrateCatalogButton');

  let client = null;
  let isAdmin = false;
  let userId = null;
  let remoteExists = false;
  let lastRemoteUpdatedAt = '';
  let syncTimer = null;
  let syncQueue = Promise.resolve();

  const setStatus = (message, kind = 'info') => {
    if (!statusNode) return;
    statusNode.textContent = message;
    statusNode.dataset.kind = kind;
  };

  const hasLocalCatalog = () => {
    const data = store.read();
    return Boolean(data.works.length || data.genres.length || data.scans.length);
  };

  const updateMigrationButton = () => {
    if (!migrateButton) return;
    migrateButton.hidden = !(isAdmin && !remoteExists && hasLocalCatalog());
  };

  const safePart = value => String(value || 'item').normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70) || 'item';

  const randomPart = () => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  async function uploadInlineImage(dataUrl, folder, name) {
    const response = await fetch(dataUrl);
    if (!response.ok) throw new Error(`Não foi possível preparar a imagem ${name}.`);
    const blob = await response.blob();
    const extension = ({ 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/avif': 'avif' })[blob.type] || 'img';
    const path = `${folder}/${safePart(name)}-${randomPart()}.${extension}`;
    const { error } = await client.storage.from(BUCKET).upload(path, blob, {
      contentType: blob.type || 'application/octet-stream',
      cacheControl: '31536000',
      upsert: false
    });
    if (error) throw new Error(`Falha ao enviar imagem de ${name}: ${error.message}`);
    return client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async function prepareCloudData(source) {
    const cloudData = store.normalize(source);
    for (const work of cloudData.works) {
      if (typeof work.cover === 'string' && work.cover.startsWith('data:image/')) {
        work.cover = await uploadInlineImage(work.cover, 'catalog-covers', work.id || work.title);
      }
    }
    for (const scan of cloudData.scans) {
      const logo = cloudData.scanLogos?.[scan];
      if (typeof logo === 'string' && logo.startsWith('data:image/')) {
        cloudData.scanLogos[scan] = await uploadInlineImage(logo, 'catalog-scans', scan);
      }
    }
    return cloudData;
  }

  async function persistCatalog(source) {
    if (!isAdmin) throw new Error('Entre com uma conta administradora para sincronizar o catálogo.');
    setStatus('Enviando obras, gêneros, scans e capas para o Supabase…');
    const cloudData = await prepareCloudData(source);
    const { data: authData, error: authError } = await client.auth.getUser();
    if (authError) throw authError;
    const row = {
      id: 'main',
      data: cloudData,
      updated_at: new Date().toISOString(),
      updated_by: authData?.user?.id || userId || null
    };
    const { error } = await client.from(TABLE).upsert(row, { onConflict: 'id' });
    if (error) throw new Error(`Não foi possível salvar o catálogo na nuvem: ${error.message}`);

    remoteExists = true;
    lastRemoteUpdatedAt = row.updated_at;
    store.replaceFromCloud(cloudData);
    updateMigrationButton();
    setStatus('Catálogo sincronizado com o Supabase. Os dois administradores e o site público usam os mesmos dados.', 'success');
  }

  function enqueueSync(snapshot) {
    syncQueue = syncQueue.catch(() => {}).then(() => persistCatalog(snapshot));
    syncQueue.catch(error => {
      console.error('[Nocturne] sincronização do catálogo:', error);
      setStatus(error.message || 'Falha ao sincronizar. Seus dados continuam neste navegador; tente novamente.', 'error');
    });
    return syncQueue;
  }

  async function refreshRemote({ initial = false } = {}) {
    const { data: row, error } = await client.from(TABLE)
      .select('data, updated_at, updated_by')
      .eq('id', 'main')
      .maybeSingle();

    if (error) throw new Error(`Não foi possível ler o catálogo compartilhado: ${error.message}`);
    if (!row) {
      remoteExists = false;
      updateMigrationButton();
      if (isAdmin && hasLocalCatalog()) {
        setStatus('Há dados antigos salvos neste navegador. Use “Migrar catálogo deste navegador” para enviá-los ao Supabase.');
      } else {
        setStatus('Banco conectado. O catálogo compartilhado ainda está vazio.');
      }
      return false;
    }

    remoteExists = true;
    updateMigrationButton();
    const changed = String(row.updated_at || '') !== lastRemoteUpdatedAt;
    lastRemoteUpdatedAt = String(row.updated_at || '');
    if (initial || changed) {
      store.replaceFromCloud(row.data || {});
      setStatus('Catálogo carregado do Supabase. As alterações ficam compartilhadas entre os administradores.', 'success');
    }
    return true;
  }

  async function initialize() {
    if (!url || !key || key.includes('COLE_SUA_')) {
      setStatus('Configure Project URL e Publishable Key no config.js para conectar o catálogo.');
      return;
    }

    if (window.NocturneAuth?.ready) {
      client = await window.NocturneAuth.ready;
    }
    if (!client) {
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
      client = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
    }

    const applySession = session => {
      isAdmin = session?.user?.app_metadata?.role === 'admin';
      userId = session?.user?.id || null;
      updateMigrationButton();
      if (isAdmin && !remoteExists && hasLocalCatalog()) {
        setStatus('Há dados antigos neste navegador. Você pode migrá-los para que o outro administrador também os veja.');
      }
    };

    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    applySession(sessionData?.session || null);

    client.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });

    await refreshRemote({ initial: true });

    // Atualizações feitas pela outra administradora chegam em tempo real.
    client.channel('nocturne-catalog-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: 'id=eq.main' }, payload => {
        const row = payload.new;
        if (!row?.data) return;
        if (row.updated_by && userId && row.updated_by === userId) return;
        remoteExists = true;
        lastRemoteUpdatedAt = String(row.updated_at || '');
        store.replaceFromCloud(row.data);
        updateMigrationButton();
        setStatus('Catálogo atualizado com alterações da outra administradora.', 'success');
      })
      .subscribe();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        refreshRemote().catch(error => console.warn('[Nocturne] atualização do catálogo:', error));
      }
    });
  }

  window.addEventListener('nocturne:changed', event => {
    if (event.detail?.source === 'cloud' || !isAdmin) return;
    window.clearTimeout(syncTimer);
    const snapshot = store.read();
    syncTimer = window.setTimeout(() => enqueueSync(snapshot), 700);
  });

  migrateButton?.addEventListener('click', async () => {
    if (!isAdmin) return setStatus('Entre com uma conta administradora para fazer a migração.', 'error');
    migrateButton.disabled = true;
    migrateButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Migrando…';
    try {
      await enqueueSync(store.read());
      if (remoteExists) setStatus('Migração concluída! O catálogo agora está salvo no Supabase.', 'success');
    } catch (error) {
      setStatus(error.message || 'Não foi possível migrar o catálogo.', 'error');
    } finally {
      migrateButton.disabled = false;
      migrateButton.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Migrar catálogo deste navegador';
      updateMigrationButton();
    }
  });

  const ready = initialize().catch(error => {
    console.error('[Nocturne] conexão com Supabase:', error);
    setStatus(error.message || 'Não foi possível conectar ao Supabase. Confira o SQL de catálogo compartilhado.', 'error');
  });
  store.ready = ready;
  window.NocturneCloud = { ready, refresh: () => refreshRemote(), migrate: () => enqueueSync(store.read()) };
})();
