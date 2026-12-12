(async () => {
  await (window.NocturneStore?.ready || Promise.resolve());
  const $ = selector => document.querySelector(selector);
  const state = window.NocturneStore.read();
  const id = new URLSearchParams(location.search).get('id');
  const work = state.works.find(item => item.id === id);
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

  if (!work) {
    $('#detailsNotFound').hidden = false;
    document.title = 'Obra não encontrada — Nocturne';
    $('#breadcrumbTitle').textContent = 'Obra não encontrada';
    return;
  }

  document.title = `${work.title} — Nocturne`;
  $('#breadcrumbTitle').textContent = work.title;
  $('#detailsLayout').hidden = false;
  $('#detailsTitle').textContent = work.title;
  if (work.altTitle) { $('#detailsAltTitle').textContent = work.altTitle; $('#detailsAltTitle').hidden = false; }
  $('#detailsCover').innerHTML = work.cover ? `<img src="${work.cover}" alt="Capa de ${escapeHTML(work.title)}">` : '<div class="details-cover-placeholder"><i class="fa-solid fa-book-open"></i></div>';
  $('#detailsBadges').innerHTML = [work.type, work.classification].filter(Boolean).map((value, i) => `<span class="details-badge ${i === 0 ? 'type' : ''}">${escapeHTML(value)}</span>`).join('') + `<span class="details-badge status">${work.status === 'completed' ? 'Concluída' : 'Em andamento'}</span>`;

  const metaFields = [
    ['author','metaAuthor'],['artist','metaArtist'],['year','metaYear'],['classification','metaClassification'],
    ['scan','metaScan'],['releaseInfo','metaReleaseInfo']
  ];
  metaFields.forEach(([field, id]) => {
    const value = work[field];
    const row = document.querySelector(`[data-field="${field}"]`);
    if (value) $( `#${id}`).textContent = value;
    else row.hidden = true;
  });
  $('#metaStatus').textContent = work.status === 'completed' ? 'Concluída' : 'Em andamento';
  $('#metaStatus').classList.add('status-value');
  if (work.type) $('#metaType').textContent = work.type;
  else document.querySelector('[data-field="type"]').hidden = true;

  if (work.genres?.length) {
    $('#detailsGenres').hidden = false;
    $('#genreTags').innerHTML = work.genres.map(genre => `<span class="detail-genre">${escapeHTML(genre)}</span>`).join('');
  }
  if (work.synopsis) { $('#synopsisPanel').hidden = false; $('#detailsSynopsis').textContent = work.synopsis; }
  const updated = work.updatedAt ? window.NocturneStore.formatDate(work.updatedAt) : 'Não informada';
  $('#updatedAt').textContent = updated;
  if (work.latestChapter) {
    $('#readLatestButton').innerHTML = `<i class="fa-solid fa-book-open"></i> Último capítulo registrado: ${escapeHTML(work.latestChapter)}`;
    $('#readLatestButton').title = 'O cadastro do capítulo está registrado, mas o leitor ainda não possui páginas vinculadas.';
  }
})();

(async () => {
  await (window.NocturneStore?.ready || Promise.resolve());
  const id = new URLSearchParams(location.search).get('id'), api = window.NocturneChapters, layout = document.querySelector('#detailsLayout');
  if (!id || !api || !layout || layout.hidden) return;
  const link = c => `./leitor.html?obra=${encodeURIComponent(id)}&cap=${encodeURIComponent(c.number)}`;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  api.list(id).then(chs => {
    const go = (sel, c, label) => { const b = document.querySelector(sel); if (!b || !c) return; b.disabled = false; b.title = ''; b.innerHTML = `<i class="fa-solid fa-book-open"></i> ${label}`; b.onclick = () => { location.href = link(c); }; };
    go('#readLatestButton', chs.at(-1), `Ler capítulo ${chs.at(-1)?.number}`);
    go('#readFirstButton', chs[0], `Começar pelo capítulo ${chs[0]?.number}`);
    const panel = document.createElement('section');
    panel.className = 'synopsis-panel';
    panel.innerHTML = '<style>.chapter-list a{display:flex;justify-content:space-between;gap:12px;padding:11px 14px;margin-top:8px;border:1px solid rgba(169,153,255,.2);border-radius:10px;color:inherit;text-decoration:none}.chapter-list a:hover{border-color:#a99aff}</style><div class="panel-small-title">Capítulos</div>' + (chs.length ? `<div class="chapter-list">${[...chs].reverse().map(c => `<a href="${link(c)}"><strong>Capítulo ${c.number}</strong><span>${esc(c.title)}</span></a>`).join('')}</div>` : '<p>Nenhum capítulo publicado ainda.</p>');
    document.querySelector('#synopsisPanel').after(panel);
  }).catch(() => {});
})();
