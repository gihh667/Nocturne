(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), tab = $('#chaptersTab');
  if (!tab) return;
  const store = window.NocturneStore, api = window.NocturneChapters;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let rows = [], pages = [], editing = null;
  const toast = (m, k = 'info') => { const t = $('#toast'); t.textContent = m; t.dataset.kind = k; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3400); };
  tab.innerHTML = `<style>.ch-pages{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:10px;margin-top:12px}.ch-page{position:relative;border:1px solid rgba(169,153,255,.22);border-radius:10px;overflow:hidden;background:#0d0a15}.ch-page img{width:100%;height:150px;object-fit:cover;display:block}.ch-page div{display:flex;justify-content:space-between;padding:4px;font-size:11px}.ch-page button{background:none;border:0;color:#cfc6ff;cursor:pointer;padding:2px 6px}</style>
  <div class="admin-page-heading"><div><div class="eyebrow">LEITURA</div><h1>Gerenciar <span>capítulos</span></h1><p>Escolha a obra, envie as páginas na ordem e publique.</p></div></div>
  <section class="admin-panel"><div class="panel-heading"><div><h2 id="chFormTitle">Novo capítulo</h2></div></div>
  <form id="chForm" class="admin-form"><div class="form-grid">
    <label class="field field-full"><span>Obra <b>*</b></span><select id="chWork"></select></label>
    <label class="field"><span>Número <b>*</b></span><input id="chNumber" type="number" step="any" min="0" required placeholder="Ex.: 12"></label>
    <label class="field"><span>Título <small>(opcional)</small></span><input id="chTitle" maxlength="120" placeholder="Nome do capítulo"></label>
    <div class="field field-full"><span>Páginas <small>(imagens, na ordem de leitura)</small></span><label class="button button-outline upload-button" for="chFiles"><i class="fa-solid fa-upload"></i> Adicionar páginas</label><input id="chFiles" type="file" accept="image/*" multiple hidden><div class="ch-pages" id="chPages"></div></div>
  </div><div class="form-actions"><button type="button" class="button button-outline" id="chCancel">Cancelar</button><button type="submit" class="button button-primary" id="chSave"><i class="fa-solid fa-check"></i> Publicar capítulo</button></div></form></section>
  <section class="admin-panel"><div class="panel-heading"><div><h2>Capítulos da obra</h2><p id="chCount"></p></div></div><div class="admin-work-list" id="chList"></div><div class="admin-empty" id="chEmpty" hidden><i class="fa-regular fa-folder-open"></i><h3>Nenhum capítulo</h3><p>Os capítulos publicados aparecem aqui.</p></div></section>`;

  const renderPages = () => {
    $('#chPages').innerHTML = pages.map((p, i) => `<div class="ch-page"><img src="${esc(p.url || p.preview)}" alt="Página ${i + 1}"><div><span>${i + 1}</span><span><button type="button" data-mv="${i},-1" aria-label="Subir">◀</button><button type="button" data-mv="${i},1" aria-label="Descer">▶</button><button type="button" data-rm="${i}" aria-label="Remover">✕</button></span></div></div>`).join('');
  };
  const reset = () => { editing = null; pages = []; $('#chNumber').value = ''; $('#chTitle').value = ''; $('#chFormTitle').textContent = 'Novo capítulo'; renderPages(); };
  const fillWorks = () => {
    const sel = $('#chWork'), cur = sel.value, works = store.read().works;
    sel.innerHTML = works.length ? works.map(w => `<option value="${esc(w.id)}">${esc(w.title)}</option>`).join('') : '<option value="">Cadastre uma obra primeiro</option>';
    if (works.some(w => w.id === cur)) sel.value = cur;
  };
  async function load() {
    const id = $('#chWork').value; rows = [];
    if (id) try { rows = await api.adminList(id); } catch (e) { toast(e.message, 'error'); }
    $('#chCount').textContent = `${rows.length} ${rows.length === 1 ? 'capítulo' : 'capítulos'}`;
    $('#chEmpty').hidden = rows.length > 0;
    $('#chList').innerHTML = [...rows].reverse().map(r => `<article class="admin-work-item"><div class="admin-work-cover"><i class="fa-solid fa-file-image"></i></div><div class="admin-work-info"><strong>Capítulo ${r.number}${r.title ? ' — ' + esc(r.title) : ''}</strong><small>${r.pages.length} páginas</small></div><div class="admin-work-actions"><button type="button" class="icon-button" data-edit="${r.id}" aria-label="Editar capítulo ${r.number}"><i class="fa-solid fa-pen"></i></button><button type="button" class="icon-button delete-icon" data-del="${r.id}" aria-label="Excluir capítulo ${r.number}"><i class="fa-regular fa-trash-can"></i></button></div></article>`).join('');
  }
  async function syncWork(workId) {
    const all = await api.adminList(workId), st = store.read(), w = st.works.find(x => x.id === workId);
    if (!w) return;
    w.latestChapter = all.length ? String(Math.max(...all.map(c => Number(c.number)))) : '';
    w.updatedAt = new Date().toISOString(); store.write(st);
  }
  tab.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mv) { const [i, d] = b.dataset.mv.split(',').map(Number), j = i + d; if (pages[j]) { [pages[i], pages[j]] = [pages[j], pages[i]]; renderPages(); } }
    if (b.dataset.rm) { pages.splice(Number(b.dataset.rm), 1); renderPages(); }
    if (b.dataset.edit) { editing = rows.find(r => r.id === b.dataset.edit); $('#chNumber').value = editing.number; $('#chTitle').value = editing.title; pages = editing.pages.map(url => ({ url })); $('#chFormTitle').textContent = `Editar capítulo ${editing.number}`; renderPages(); $('#chForm').scrollIntoView({ behavior: 'smooth' }); }
    if (b.dataset.del) {
      const r = rows.find(x => x.id === b.dataset.del);
      if (!confirm(`Excluir o capítulo ${r.number}? As páginas também serão apagadas.`)) return;
      try { await api.remove(r); await syncWork(r.work_id); reset(); await load(); toast('Capítulo excluído.'); } catch (err) { toast(err.message, 'error'); }
    }
  });
  $('#chFiles').addEventListener('change', e => {
    [...e.target.files].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true })).forEach(file => pages.push({ file, preview: URL.createObjectURL(file) }));
    e.target.value = ''; renderPages();
  });
  $('#chWork').addEventListener('change', () => { reset(); load(); });
  $('#chCancel').addEventListener('click', reset);
  $('#chForm').addEventListener('submit', async e => {
    e.preventDefault();
    const workId = $('#chWork').value, number = Number($('#chNumber').value), btn = $('#chSave');
    if (!workId) return toast('Escolha uma obra.', 'error');
    if (!pages.length) return toast('Adicione ao menos uma página.', 'error');
    btn.disabled = true;
    try {
      const id = editing?.id || crypto.randomUUID(), urls = [];
      for (const [i, p] of pages.entries()) { btn.textContent = `Enviando página ${i + 1} de ${pages.length}...`; urls.push(p.url || await api.upload(p.file, `${workId}/${id}/${Date.now()}-${i}`)); }
      await api.save({ id, work_id: workId, number, title: $('#chTitle').value.trim(), pages: urls });
      if (editing) await api.removeFiles(editing.pages.filter(u => !urls.includes(u)));
      await syncWork(workId); reset(); await load(); toast('Capítulo publicado.');
    } catch (err) { toast(err.message || 'Não foi possível publicar o capítulo.', 'error'); }
    finally { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check"></i> Publicar capítulo'; }
  });
  document.querySelector('[data-tab="chapters"]')?.addEventListener('click', () => { fillWorks(); load(); });
  window.addEventListener('nocturne:changed', fillWorks);
  fillWorks();
})();
