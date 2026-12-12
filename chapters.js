(() => {
  'use strict';
  const cfg = window.NOCTURNE_CONFIG || {}, base = String(cfg.supabaseUrl || '').replace(/\/$/, ''), BUCKET = 'nocturne-media';
  const rest = async query => {
    const r = await fetch(`${base}/rest/v1/chapters?${query}`, { headers: { apikey: cfg.publishableKey } });
    if (!r.ok) throw new Error('Não foi possível carregar os capítulos. Confira config.js e se o SQL de capítulos foi executado.');
    return r.json();
  };
  const client = () => { const c = window.NocturneAuth?.client(); if (!c) throw new Error('Entre no painel para continuar.'); return c; };
  const wid = id => encodeURIComponent(id);
  async function compress(file) {
    if (!file.type.startsWith('image/')) throw new Error(`“${file.name}” não é uma imagem.`);
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`Não foi possível ler “${file.name}”.`)); i.src = URL.createObjectURL(file); });
    const k = Math.min(1, 1400 / img.width, Math.sqrt(16e6 / (img.width * img.height)));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/webp', .85));
    return blob && blob.type === 'image/webp' ? blob : new Promise(ok => c.toBlob(ok, 'image/jpeg', .85));
  }
  window.NocturneChapters = {
    list: workId => rest(`work_id=eq.${wid(workId)}&select=id,number,title&order=number.asc`),
    get: async (workId, number) => (await rest(`work_id=eq.${wid(workId)}&number=eq.${wid(number)}&select=*&limit=1`))[0] || null,
    adminList: async workId => {
      const { data, error } = await client().from('chapters').select('*').eq('work_id', workId).order('number');
      if (error) throw error; return data;
    },
    save: async row => {
      const { error } = await client().from('chapters').upsert(row);
      if (error) throw new Error(error.code === '23505' ? 'Já existe um capítulo com esse número nesta obra.' : error.message);
    },
    remove: async row => {
      const c = client(), { error } = await c.from('chapters').delete().eq('id', row.id);
      if (error) throw error;
      await window.NocturneChapters.removeFiles(row.pages || []);
    },
    removeFiles: async urls => {
      const paths = urls.map(u => u.split(`/${BUCKET}/`)[1]).filter(Boolean);
      if (paths.length) await client().storage.from(BUCKET).remove(paths).catch(() => {});
    },
    upload: async (file, path) => {
      const blob = await compress(file), c = client(), full = `${path}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
      const { error } = await c.storage.from(BUCKET).upload(full, blob, { contentType: blob.type, cacheControl: '31536000' });
      if (error) throw new Error(`Falha ao enviar imagem: ${error.message}`);
      return c.storage.from(BUCKET).getPublicUrl(full).data.publicUrl;
    }
  };
})();
