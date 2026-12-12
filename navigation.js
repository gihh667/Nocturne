(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const store = window.NocturneStore;
  const genreGrid = $('#megaGenreGrid');
  const genreEmpty = $('#megaGenreEmpty');
  const overlay = $('#genreMega');
  const toggle = $('#genresToggle');
  const closeButton = $('#closeGenres');
  const menu = $('#mainNav');
  const menuButton = $('#mobileMenu');

  function escapeHTML(value = '') {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
  function renderGenres() {
    if (!genreGrid || !store) return;
    const genres = [...store.read().genres].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    genreGrid.innerHTML = genres.map(genre => `<a class="mega-genre-link" href="./biblioteca.html?genero=${encodeURIComponent(genre)}">${escapeHTML(genre)}</a>`).join('');
    if (genreEmpty) genreEmpty.hidden = genres.length > 0;
  }
  function closeGenres() {
    if (!overlay) return;
    overlay.hidden = true;
    toggle?.setAttribute('aria-expanded', 'false');
    toggle?.classList.remove('active');
  }
  function openGenres() {
    if (!overlay) return;
    renderGenres();
    overlay.hidden = false;
    toggle?.setAttribute('aria-expanded', 'true');
    toggle?.classList.add('active');
  }
  // Em telas com mouse, o mega menu abre ao passar o cursor; em telas touch, abre por toque.
  let closeTimer;
  const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  function scheduleClose() {
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(closeGenres, 180);
  }
  function cancelClose() { window.clearTimeout(closeTimer); }
  toggle?.addEventListener('click', event => {
    event.stopPropagation();
    if (canHover()) {
      if (overlay.hidden) openGenres();
      return;
    }
    if (overlay.hidden) openGenres(); else closeGenres();
  });
  toggle?.addEventListener('pointerenter', () => { if (canHover()) { cancelClose(); openGenres(); } });
  toggle?.addEventListener('pointerleave', () => { if (canHover()) scheduleClose(); });
  overlay?.addEventListener('pointerenter', cancelClose);
  overlay?.addEventListener('pointerleave', event => {
    if (canHover() && !overlay.contains(event.relatedTarget)) scheduleClose();
  });
  toggle?.addEventListener('focus', () => openGenres());
  closeButton?.addEventListener('click', closeGenres);
  overlay?.addEventListener('click', event => { if (event.target === overlay) closeGenres(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeGenres(); });

  menuButton?.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    menuButton.classList.toggle('active', open);
    menuButton.setAttribute('aria-expanded', String(open));
  });
  menu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    menu.classList.remove('open');
    menuButton?.classList.remove('active');
    menuButton?.setAttribute('aria-expanded', 'false');
    closeGenres();
  }));

  const globalSearch = $('#globalSearchInput');
  globalSearch?.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const query = globalSearch.value.trim();
      window.location.href = query ? `./biblioteca.html?q=${encodeURIComponent(query)}` : './biblioteca.html';
    }
  });
  window.addEventListener('nocturne:changed', renderGenres);
  window.addEventListener('storage', event => { if (!event.key || event.key === store.storageKey) renderGenres(); });
  renderGenres();
})();