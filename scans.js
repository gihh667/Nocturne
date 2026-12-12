(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const store = window.NocturneStore;
  const ui = window.NocturneCatalogUI;
  let selected = new URLSearchParams(location.search).get('scan') || 'all';

  const normalizeName = value => String(value ?? '').trim().toLocaleLowerCase('pt-BR');
  const workBelongsToScan = (work, scan) => {
    const names = Array.isArray(work.scan)
      ? work.scan
      : String(work.scan || '').split(/[;,|]/);
    return names.some(name => normalizeName(name) === normalizeName(scan));
  };
  const sortWorks = works => [...works].sort((a, b) => {
    const dateA = new Date(a.updatedAt || a.createdAt || 0).getTime() || 0;
    const dateB = new Date(b.updatedAt || b.createdAt || 0).getTime() || 0;
    return dateB - dateA || String(a.title || '').localeCompare(String(b.title || ''), 'pt-BR');
  });

  function render() {
    if (!store?.read || !ui?.workCard) return;
    const state = store.read();
    const works = Array.isArray(state.works) ? state.works : [];
    const scans = Array.isArray(state.scans) ? state.scans : [];
    if (selected !== 'all' && !scans.some(scan => normalizeName(scan) === normalizeName(selected))) selected = 'all';

    $('#scanCount').textContent = `${scans.length} ${scans.length === 1 ? 'scan' : 'scans'}`;
    $('#scansEmpty').hidden = scans.length > 0;
    $('#scanFilters').innerHTML = scans.length
      ? `<button class="filter-chip ${selected === 'all' ? 'selected' : ''}" data-scan="all" type="button">Todas</button>` +
        scans.map(scan => `<button class="filter-chip ${normalizeName(selected) === normalizeName(scan) ? 'selected' : ''}" data-scan="${ui.escapeHTML(scan)}" type="button">${ui.escapeHTML(scan)}</button>`).join('')
      : '';
    $('#scanFilters').querySelectorAll('[data-scan]').forEach(button => {
      button.addEventListener('click', () => {
        selected = button.dataset.scan || 'all';
        render();
      });
    });

    // "Todas" deve exibir o catálogo completo, não esconder a grade.
    // Assim, obras de qualquer scan também aparecem sem selecionar uma equipe individual.
    const isAll = selected === 'all';
    const list = sortWorks(isAll ? works : works.filter(work => workBelongsToScan(work, selected)));
    const results = $('#scanResults');
    results.hidden = false;
    $('#scanResultTitle').textContent = isAll ? 'Todas as obras' : selected;
    $('#scanResultCount').textContent = `${list.length} ${list.length === 1 ? 'obra' : 'obras'}`;
    $('#scanGrid').innerHTML = list.map(ui.workCard).join('');
    $('#scanNoWorks').hidden = list.length > 0;
    const emptyTitle = $('#scanNoWorks h3');
    const emptyText = $('#scanNoWorks p');
    if (emptyTitle) emptyTitle.textContent = isAll ? 'Nenhuma obra cadastrada' : 'Nenhuma obra nesta scan';
    if (emptyText) emptyText.textContent = isAll
      ? 'Cadastre uma obra no painel administrativo para ela aparecer aqui.'
      : 'Não há obras associadas a este filtro.';
  }

  window.addEventListener('nocturne:changed', render);
  window.addEventListener('storage', event => { if (event.key === store.storageKey) render(); });
  render();
})();
