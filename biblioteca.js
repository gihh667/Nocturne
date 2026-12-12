(() => {
  const $ = selector => document.querySelector(selector);
  const store = window.NocturneStore, ui = window.NocturneCatalogUI;
  const params = new URLSearchParams(location.search);
  let selectedGenre = params.get('genero') || 'all';
  const searchInput = $('#librarySearch'), sortSelect = $('#sortSelect'), statusFilter = $('#statusFilter');
  searchInput.value = params.get('q') || '';
  const sorts = { recent:'Mais recentes', updated:'Atualizadas recentemente', az:'A–Z', za:'Z–A', completed:'Concluídas' };
  function renderFilters(data) {
    const genres = [...data.genres].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    $('#libraryGenres').innerHTML = `<button class="filter-chip ${selectedGenre === 'all' ? 'selected' : ''}" data-genre="all">Todos</button>` + genres.map(g => `<button class="filter-chip ${selectedGenre === g ? 'selected' : ''}" data-genre="${ui.escapeHTML(g)}">${ui.escapeHTML(g)}</button>`).join('');
    $('#libraryGenreEmpty').hidden = genres.length > 0;
    $('#libraryGenres').querySelectorAll('[data-genre]').forEach(button => button.addEventListener('click', () => { selectedGenre = button.dataset.genre; render(); }));
  }
  function render() {
    const data = store.read(); renderFilters(data);
    const query = searchInput.value.trim().toLocaleLowerCase('pt-BR');
    let list = data.works.filter(work => {
      const words = [work.title, work.altTitle, work.type, work.synopsis, ...(work.genres || [])].join(' ').toLocaleLowerCase('pt-BR');
      return (!query || words.includes(query)) && (selectedGenre === 'all' || (work.genres || []).includes(selectedGenre)) && (statusFilter.value === 'all' || work.status === statusFilter.value);
    });
    const byDate = (a,b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    switch (sortSelect.value) {
      case 'updated': list.sort((a,b)=>new Date(b.updatedAt || 0)-new Date(a.updatedAt || 0)); break;
      case 'az': list.sort((a,b)=>a.title.localeCompare(b.title,'pt-BR')); break;
      case 'za': list.sort((a,b)=>b.title.localeCompare(a.title,'pt-BR')); break;
      case 'completed': list.sort((a,b)=>(b.status==='completed')-(a.status==='completed') || byDate(a,b)); break;
      default: list.sort(byDate);
    }
    $('#libraryGrid').innerHTML = list.map(ui.workCard).join('');
    $('#libraryCount').textContent = list.length;
    $('#librarySortLabel').textContent = sorts[sortSelect.value];
    $('#libraryEmpty').hidden = list.length > 0;
    $('#libraryEmptyTitle').textContent = data.works.length ? 'Nenhuma obra encontrada' : 'Nenhuma obra cadastrada';
    $('#libraryEmptyText').textContent = data.works.length ? 'Tente mudar os filtros ou a pesquisa.' : 'As obras adicionadas pelo painel aparecerão nesta biblioteca.';
  }
  searchInput.addEventListener('input', render); sortSelect.addEventListener('change',render); statusFilter.addEventListener('change',render);
  $('#clearGenre').addEventListener('click',()=>{selectedGenre='all';render();});
  window.addEventListener('nocturne:changed',render); window.addEventListener('storage',e=>{if(e.key===store.storageKey)render();});
  render();
})();