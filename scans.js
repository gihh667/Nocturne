(() => {
  const $ = selector => document.querySelector(selector);
  const store = window.NocturneStore, ui = window.NocturneCatalogUI;
  let selected = new URLSearchParams(location.search).get('scan') || 'all';
  function render() {
    const state = store.read(), scans = state.scans;
    const logo = (name, cls) => state.scanLogos?.[name] ? `<img class="${cls}" src="${ui.escapeHTML(state.scanLogos[name])}" alt="">` : '';
    if (selected !== 'all' && !scans.includes(selected)) selected = 'all';
    $('#scanCount').textContent = `${scans.length} ${scans.length === 1 ? 'scan' : 'scans'}`;
    $('#scansEmpty').hidden = scans.length > 0;
    $('#scanFilters').innerHTML = scans.length ? `<button class="filter-chip ${selected === 'all' ? 'selected' : ''}" data-scan="all">Todas</button>` + scans.map(scan => `<button class="filter-chip ${selected === scan ? 'selected' : ''}" data-scan="${ui.escapeHTML(scan)}">${logo(scan, 'scan-chip-logo')}${ui.escapeHTML(scan)}</button>`).join('') : '';
    $('#scanFilters').querySelectorAll('[data-scan]').forEach(button => button.addEventListener('click', () => { selected = button.dataset.scan; render(); }));
    const results = $('#scanResults');
    results.hidden = selected === 'all' || !scans.includes(selected);
    if (selected !== 'all' && scans.includes(selected)) {
      const list = state.works.filter(work => (work.scan || '').trim() === selected).sort((a,b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
      $('#scanResultTitle').innerHTML = logo(selected, 'scan-title-logo') + ui.escapeHTML(selected);
      $('#scanResultCount').textContent = `${list.length} ${list.length === 1 ? 'obra' : 'obras'}`;
      $('#scanGrid').innerHTML = list.map(ui.workCard).join('');
      $('#scanNoWorks').hidden = list.length > 0;
    }
  }
  window.addEventListener('nocturne:changed', render);
  window.addEventListener('storage', event => { if (event.key === store.storageKey) render(); });
  render();
})();
