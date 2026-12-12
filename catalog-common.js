(() => {
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  function workCard(work) {
    const cover = work.cover
      ? `<img src="${escapeHTML(work.cover)}" alt="Capa de ${escapeHTML(work.title)}" loading="lazy" decoding="async">`
      : `<div class="cover-placeholder"><i class="fa-solid fa-book-open"></i><span>NOCTURNE</span></div>`;
    const status = work.status === 'completed' ? 'Concluída' : work.status === 'hiatus' ? 'Hiatus' : 'Em andamento';
    const tags = (work.genres || []).slice(0, 3).map(genre => `<i>${escapeHTML(genre)}</i>`).join('');
    const type = work.type ? `<span>${escapeHTML(work.type)}</span>` : '<span> </span>';
    return `<a class="work-card" href="./detalhes.html?id=${encodeURIComponent(work.id)}" aria-label="Abrir detalhes de ${escapeHTML(work.title)}">
      <span class="card-cover">${cover}<span class="card-status ${work.status === 'completed' ? 'completed' : work.status === 'hiatus' ? 'hiatus' : ''}">${status}</span></span>
      <span class="card-info"><strong>${escapeHTML(work.title)}</strong>${work.altTitle ? `<small>${escapeHTML(work.altTitle)}</small>` : ''}
        <span class="card-meta">${type}<span>${work.updatedAt ? escapeHTML(window.NocturneStore.formatDate(work.updatedAt)) : ''}</span></span>
        ${tags ? `<span class="card-tags">${tags}</span>` : ''}
      </span>
    </a>`;
  }
  function setEmpty(empty, hasItems) { if (empty) empty.hidden = hasItems; }
  window.NocturneCatalogUI = { escapeHTML, workCard, setEmpty };
})();
