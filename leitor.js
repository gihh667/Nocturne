(async () => {
  'use strict';
  await (window.NocturneStore?.ready || Promise.resolve());
  const q = new URLSearchParams(location.search), workId = q.get('obra'), num = q.get('cap');
  const main = document.querySelector('main'), api = window.NocturneChapters;
  if (!workId || num === null || !main || !api) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  document.head.insertAdjacentHTML('beforeend', '<style>.reader-view{max-width:860px;margin:0 auto;padding:28px 12px 60px;color:#eae6f5}.reader-title{text-align:center;margin-bottom:14px}.reader-title h1{margin:0;font-size:22px}.reader-title p{margin:4px 0 0;color:#aaa2ba}.reader-nav{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:14px 0}.reader-nav a,.reader-nav select{padding:9px 14px;border:1px solid rgba(169,153,255,.3);border-radius:10px;background:#1a1328;color:#eae6f5;text-decoration:none;font:600 13px "DM Sans",sans-serif}.reader-pages img{display:block;width:100%;height:auto;margin:0 auto}.reader-msg{text-align:center;padding:60px 0;color:#aaa2ba}</style>');
  main.className = 'reader-view'; main.innerHTML = '<p class="reader-msg">Carregando capítulo...</p>';
  const work = window.NocturneStore?.read().works.find(w => w.id === workId);
  Promise.all([api.get(workId, num), api.list(workId)]).then(([ch, all]) => {
    if (!ch) throw new Error('Capítulo não encontrado.');
    const i = all.findIndex(c => Number(c.number) === Number(ch.number)), prev = all[i - 1], next = all[i + 1];
    const url = c => `./leitor.html?obra=${encodeURIComponent(workId)}&cap=${encodeURIComponent(c.number)}`;
    const nav = `<nav class="reader-nav"><a href="./detalhes.html?id=${encodeURIComponent(workId)}">Obra</a>${prev ? `<a href="${url(prev)}">‹ Anterior</a>` : ''}<select aria-label="Capítulo">${all.map(c => `<option value="${url(c)}" ${c.id === ch.id ? 'selected' : ''}>Capítulo ${c.number}</option>`).join('')}</select>${next ? `<a href="${url(next)}">Próximo ›</a>` : ''}</nav>`;
    document.title = `${work?.title || 'Nocturne'} — Capítulo ${ch.number}`;
    main.innerHTML = `<header class="reader-title"><h1>${esc(work?.title || 'Nocturne')}</h1><p>Capítulo ${ch.number}${ch.title ? ' — ' + esc(ch.title) : ''}</p></header>${nav}<div class="reader-pages">${ch.pages.map((p, n) => `<img src="${esc(p)}" alt="Página ${n + 1}" loading="lazy">`).join('')}</div>${nav}`;
    main.querySelectorAll('select').forEach(s => s.addEventListener('change', () => { location.href = s.value; }));
  }).catch(e => { main.innerHTML = `<p class="reader-msg">${esc(e.message)}</p>`; });
})();
