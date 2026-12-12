(() => {
  const $ = selector => document.querySelector(selector);
  const store = window.NocturneStore;
  const ui = window.NocturneCatalogUI;
  let featuredIndex = 0;
  let featuredTimer = null;
  let featuredWorks = [];
  let carouselPaused = false;

  function renderFeatured() {
    const track = $('#featuredTrack');
    const controls = $('#featuredControls');
    const dots = $('#featuredDots');
    if (!track || !controls || !dots) return;
    featuredWorks = [...store.read().works]
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
      .slice(0, 8);
    if (!featuredWorks.length) {
      track.innerHTML = '<div class="featured-placeholder"><span>NOCTURNE</span><h2>Suas próximas leituras aparecem aqui.</h2><p>Cadastre uma obra no painel administrativo para começar.</p></div>';
      controls.hidden = true;
      window.clearInterval(featuredTimer);
      return;
    }
    featuredIndex = featuredIndex % featuredWorks.length;
    track.innerHTML = featuredWorks.map((work, index) => {
      const cover = work.cover ? `<img class="featured-image" src="${ui.escapeHTML(work.cover)}" alt="Capa de ${ui.escapeHTML(work.title)}">` : '<div class="featured-image featured-no-cover"></div>';
      const genres = (work.genres || []).slice(0, 4).map(g => `<span>${ui.escapeHTML(g)}</span>`).join('');
      const synopsis = work.synopsis ? `<p>${ui.escapeHTML(work.synopsis)}</p>` : '';
      const chapter = work.latestChapter ? `<small class="featured-chapter">Capítulo ${ui.escapeHTML(work.latestChapter)}</small>` : '';
      const status = work.status === 'completed' ? 'Concluída' : work.status === 'hiatus' ? 'Hiatus' : 'Em andamento';
      return `<article class="featured-slide ${index === featuredIndex ? 'is-active' : ''}" data-slide="${index}" aria-hidden="${index !== featuredIndex}">
        ${cover}<div class="featured-shade"></div><div class="featured-copy"><span class="featured-status">${status}</span><div class="featured-tags">${genres}</div><h2>${ui.escapeHTML(work.title)}</h2>${synopsis}${chapter}<a class="featured-read" href="./detalhes.html?id=${encodeURIComponent(work.id)}"><i class="fa-solid fa-book-open"></i> Ver detalhes</a></div>
      </article>`;
    }).join('');
    dots.innerHTML = featuredWorks.map((work, index) => `<button type="button" class="featured-dot ${index === featuredIndex ? 'active' : ''}" data-featured-index="${index}" aria-label="Mostrar ${ui.escapeHTML(work.title)}" aria-current="${index === featuredIndex ? 'true' : 'false'}"></button>`).join('');
    controls.hidden = featuredWorks.length < 2;
    dots.querySelectorAll('[data-featured-index]').forEach(button => button.addEventListener('click', () => showFeatured(Number(button.dataset.featuredIndex))));
    if (featuredWorks.length > 1) startFeaturedTimer(); else window.clearInterval(featuredTimer);
  }

  function showFeatured(index) {
    if (!featuredWorks.length) return;
    featuredIndex = (index + featuredWorks.length) % featuredWorks.length;
    document.querySelectorAll('.featured-slide').forEach((slide, i) => {
      slide.classList.toggle('is-active', i === featuredIndex);
      slide.setAttribute('aria-hidden', String(i !== featuredIndex));
    });
    document.querySelectorAll('.featured-dot').forEach((dot, i) => {
      dot.classList.toggle('active', i === featuredIndex);
      dot.setAttribute('aria-current', String(i === featuredIndex));
    });
    startFeaturedTimer();
  }
  function startFeaturedTimer() {
    window.clearInterval(featuredTimer);
    if (featuredWorks.length > 1 && !carouselPaused && !document.hidden && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      featuredTimer = window.setInterval(() => showFeatured(featuredIndex + 1), 6500);
    }
  }

  function render() {
    const works = store.read().works;
    
    // Exibe todo o catálogo nas seções de novidades, sem limitar a data ao dia atual
    // ou ocultar obras antigas: cada obra atualizada/adicionada permanece acessível.
    const updated = works.filter(work => work.updatedAt)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
    const added = [...works].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    $('#updatedGrid').innerHTML = updated.map(ui.workCard).join('');
    $('#newGrid').innerHTML = added.map(ui.workCard).join('');
    $('#updatedCount').textContent = `${updated.length} ${updated.length === 1 ? 'obra' : 'obras'}`;
    $('#newCount').textContent = `${added.length} ${added.length === 1 ? 'obra' : 'obras'}`;
    ui.setEmpty($('#updatedEmpty'), updated.length > 0);
    ui.setEmpty($('#newEmpty'), added.length > 0);
    renderFeatured();
  }
  const featuredTrack = $('#featuredTrack');
  featuredTrack?.addEventListener('mouseenter', () => { carouselPaused = true; window.clearInterval(featuredTimer); });
  featuredTrack?.addEventListener('mouseleave', () => { carouselPaused = false; startFeaturedTimer(); });
  featuredTrack?.addEventListener('focusin', () => { carouselPaused = true; window.clearInterval(featuredTimer); });
  featuredTrack?.addEventListener('focusout', event => { if (!featuredTrack.contains(event.relatedTarget)) { carouselPaused = false; startFeaturedTimer(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) window.clearInterval(featuredTimer); else startFeaturedTimer(); });
  $('#featuredPrev')?.addEventListener('click', () => showFeatured(featuredIndex - 1));
  $('#featuredNext')?.addEventListener('click', () => showFeatured(featuredIndex + 1));
  window.addEventListener('nocturne:changed', render);
  window.addEventListener('storage', event => { if (event.key === store.storageKey) render(); });
  render();
  if (window.gsap && window.ScrollTrigger && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.from('.welcome-copy > *', { y: 22, opacity: 0, duration: .7, stagger: .1, ease: 'power3.out' });
    gsap.from('.welcome-art', { y: 20, opacity: 0, duration: .85, delay: .15, ease: 'power3.out' });
    gsap.utils.toArray('.content-section').forEach(section => gsap.from(section, { y: 22, opacity: 0, duration: .6, scrollTrigger: { trigger: section, start: 'top 90%' } }));
  }
})();
function criarFloco() {
  const floco = document.createElement('div');
  floco.className = 'floco-neve';
  floco.textContent = '❄';
  
  floco.style.left = Math.random() * 100 + 'vw';
  floco.style.fontSize = (Math.random() * 14 + 10) + 'px';
  // A linha de opacity foi removida aqui para o fade do CSS funcionar
  
  const duracao = Math.random() * 4 + 4;
  floco.style.animationDuration = duracao + 's';

  document.body.appendChild(floco);
  setTimeout(() => floco.remove(), duracao * 1000);
}

setInterval(criarFloco, 180);

