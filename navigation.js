(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const store = window.NocturneStore;
  const genreGrid = $('#megaGenreGrid');
  const genreEmpty = $('#megaGenreEmpty');
  const overlay = $('#genreMega');
  const toggle = $('#genresToggle');
  const closeButton = $('#closeGenres');
  const menu = $('#mainNav');
  const menuButton = $('#mobileMenu');

  const escapeHTML = value => String(value).replace(/[&<>"']/g, char =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

  function renderGenres() {
    if (!genreGrid || !store?.read) return;
    const genres = [...(store.read().genres || [])].sort((a,b)=>a.localeCompare(b,'pt-BR'));
    genreGrid.innerHTML = genres.map(genre =>
      `<a class="mega-genre-link" href="./biblioteca.html?genero=${encodeURIComponent(genre)}">${escapeHTML(genre)}</a>`
    ).join('');
    if (genreEmpty) genreEmpty.hidden = genres.length > 0;
  }
  function closeMenu() {
    menu?.classList.remove('open');
    menuButton?.classList.remove('active');
    menuButton?.setAttribute('aria-expanded','false');
    menuButton?.setAttribute('aria-label','Abrir menu');
  }
  function openMenu() {
    if (!menu || !menuButton) return;
    menu.classList.add('open');
    menuButton.classList.add('active');
    menuButton.setAttribute('aria-expanded','true');
    menuButton.setAttribute('aria-label','Fechar menu');
  }
  function closeGenres() {
    if (!overlay) return;
    overlay.hidden = true;
    toggle?.setAttribute('aria-expanded','false');
    toggle?.classList.remove('active');
  }
  function openGenres() {
    if (!overlay) return;
    renderGenres();
    overlay.hidden = false;
    toggle?.setAttribute('aria-expanded','true');
    toggle?.classList.add('active');
  }

  menuButton?.addEventListener('click', event => {
    event.stopPropagation();
    menu?.classList.contains('open') ? closeMenu() : openMenu();
  });
  menu?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('click', event => {
    if (menu?.classList.contains('open') && !menu.contains(event.target) && !menuButton?.contains(event.target)) closeMenu();
  });

  toggle?.addEventListener('click', event => {
    event.stopPropagation();
    if (overlay?.hidden) openGenres(); else closeGenres();
  });
  closeButton?.addEventListener('click', closeGenres);
  overlay?.addEventListener('click', event => { if (event.target === overlay) closeGenres(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { closeMenu(); closeGenres(); }
  });

  const globalSearch = $('#globalSearchInput');
  globalSearch?.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const query = globalSearch.value.trim();
      window.location.href = query ? `./biblioteca.html?q=${encodeURIComponent(query)}` : './biblioteca.html';
    }
  });
  window.addEventListener('nocturne:changed', renderGenres);
  window.addEventListener('storage', renderGenres);
  renderGenres();
})();
