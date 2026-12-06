import { artworks } from './artworks.js';

const categoryNames = {
  character: 'Персонаж', boss: 'Босс / существо', world: 'Мир / локация', artifact: 'Артефакт'
};

const header = document.querySelector('[data-header]');
const themeButton = document.querySelector('.theme-toggle');
const menuButton = document.querySelector('.menu-toggle');
const menu = document.querySelector('.site-nav');

function updateThemeButton() {
  if (!themeButton) return;
  const light = document.documentElement.dataset.theme === 'light';
  themeButton.setAttribute('aria-pressed', String(light));
  themeButton.setAttribute('aria-label', light ? 'Включить тёмную тему' : 'Включить светлую тему');
  const icon = themeButton.querySelector('.theme-toggle__icon');
  if (icon) icon.textContent = light ? '☼' : '☾';
}

function setTheme(nextTheme) {
  document.documentElement.dataset.theme = nextTheme;
  document.documentElement.style.colorScheme = nextTheme;
  try { localStorage.setItem('btf-theme', nextTheme); } catch (error) { /* Сайт продолжает работать без сохранения темы. */ }
  updateThemeButton();
}

themeButton?.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
});
updateThemeButton();

menuButton?.addEventListener('click', () => {
  const isOpen = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!isOpen));
  menuButton.setAttribute('aria-label', isOpen ? 'Открыть меню' : 'Закрыть меню');
  menu?.classList.toggle('is-open', !isOpen);
});
menu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  menu.classList.remove('is-open');
  menuButton?.setAttribute('aria-expanded', 'false');
  menuButton?.setAttribute('aria-label', 'Открыть меню');
}));

// A slim reading-progress line; it never affects layout or navigation.
const progress = document.querySelector('.scroll-progress span');
let scrollQueued = false;
window.addEventListener('scroll', () => {
  if (!progress || scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    progress.style.width = `${ratio * 100}%`;
    scrollQueued = false;
  });
}, { passive: true });

// Quiet reveal animation with an accessible fallback.
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.intro-band, .world-panel, .featured-card, .section-heading, .art-card, .about-layout, .source-list a, .feedback-section').forEach((el) => {
    el.setAttribute('data-reveal', '');
    revealObserver.observe(el);
  });
}

// Card markup is generated from one local dataset, so filters and captions stay consistent.
function makeCard(item, index) {
  const article = document.createElement('article');
  article.className = 'art-card';
  article.dataset.artId = item.id;
  article.innerHTML = `
    <button class="art-card__open" type="button" aria-label="Открыть материал: ${escapeHtml(item.title)}">
      <span class="art-card__media"><img src="${escapeAttr(item.image)}" alt="${escapeAttr(item.title + '. ' + item.subtitle)}" loading="lazy" decoding="async"></span>
      <span class="art-card__meta"><span>${escapeHtml(item.game)}</span><span>${escapeHtml(item.kind)}</span></span>
      <span class="art-card__title">${escapeHtml(item.title)}<span aria-hidden="true">↗</span></span>
      <span class="art-card__subtitle">${escapeHtml(item.subtitle)}</span>
    </button>`;
  const img = article.querySelector('img');
  img?.addEventListener('error', () => {
    img.parentElement.classList.add('is-missing');
    img.removeAttribute('src');
  }, { once: true });
  article.querySelector('button').addEventListener('click', () => openLightbox(item));
  return article;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
}
function escapeAttr(value = '') { return escapeHtml(value); }

const galleryRoot = document.querySelector('[data-art-grid]');
if (galleryRoot) {
  const collection = galleryRoot.dataset.collection || 'all';
  const search = document.querySelector('[data-search]');
  const clearSearchButton = document.querySelector('[data-clear-search]');
  const resultCount = document.querySelector('[data-results-count]');
  const emptyState = document.querySelector('[data-empty]');
  let gameFilter = new URLSearchParams(location.search).get('game') || 'all';
  let categoryFilter = 'all';
  if (!['all', 'dark-souls', 'elden-ring'].includes(gameFilter)) gameFilter = 'all';

  function setActiveFilter(selector, value) {
    document.querySelectorAll(selector).forEach((button) => {
      const active = button.dataset.gameFilter === value || button.dataset.categoryFilter === value;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function render() {
    const query = (search?.value || '').trim().toLocaleLowerCase('ru');
    const filtered = artworks.filter((item) => {
      const collectionMatch = collection === 'all' || item.category === collection;
      const gameMatch = gameFilter === 'all' || item.gameKey === gameFilter;
      const categoryMatch = categoryFilter === 'all' || item.category === categoryFilter;
      const searchable = `${item.title} ${item.subtitle} ${item.game} ${item.kind} ${item.description}`.toLocaleLowerCase('ru');
      return collectionMatch && gameMatch && categoryMatch && searchable.includes(query);
    });
    galleryRoot.replaceChildren(...filtered.map(makeCard));
    if (resultCount) resultCount.textContent = `${filtered.length} ${pluralize(filtered.length, 'работа', 'работы', 'работ')}`;
    if (emptyState) emptyState.hidden = filtered.length !== 0;
  }

  document.querySelectorAll('[data-game-filter]').forEach((button) => button.addEventListener('click', () => {
    gameFilter = button.dataset.gameFilter;
    setActiveFilter('[data-game-filter]', gameFilter);
    render();
  }));
  document.querySelectorAll('[data-category-filter]').forEach((button) => button.addEventListener('click', () => {
    categoryFilter = button.dataset.categoryFilter;
    setActiveFilter('[data-category-filter]', categoryFilter);
    render();
  }));
  function syncClearSearchButton() {
    if (clearSearchButton && search) clearSearchButton.hidden = search.value.length === 0;
  }
  search?.addEventListener('input', () => { syncClearSearchButton(); render(); });
  clearSearchButton?.addEventListener('click', () => {
    if (!search) return;
    search.value = '';
    syncClearSearchButton();
    render();
    search.focus();
  });
  syncClearSearchButton();
  setActiveFilter('[data-game-filter]', gameFilter);
  render();
}

function pluralize(n, one, few, many) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if ([2,3,4].includes(n10) && ![12,13,14].includes(n100)) return few;
  return many;
}

// Homepage featured works: same records as the collections, not disconnected placeholders.
const featuredGrid = document.querySelector('[data-featured-grid]');
if (featuredGrid) {
  const featuredIds = ['ds-high-wall', 'er-ranni', 'er-radahn'];
  const featuredItems = featuredIds.map((id) => artworks.find((item) => item.id === id)).filter(Boolean);
  featuredGrid.replaceChildren(...featuredItems.map((item, index) => {
    const card = document.createElement('article');
    card.className = 'featured-card';
    card.innerHTML = `<a class="featured-card__image" href="gallery.html" aria-label="Перейти в галерею к материалу ${escapeHtml(item.title)}"><img src="${escapeAttr(item.image)}" alt="${escapeAttr(item.title)}" loading="lazy"><span class="sr-only">Открыть галерею</span></a><div class="featured-card__info"><div><small>${escapeHtml(item.game)} · ${escapeHtml(categoryNames[item.category])}</small><strong>${escapeHtml(item.title)}</strong></div><span class="featured-card__arrow" aria-hidden="true">↗</span></div>`;
    const img = card.querySelector('img');
    img?.addEventListener('error', () => {
      card.querySelector('.featured-card__image').classList.add('is-missing');
      img.removeAttribute('src');
    }, { once: true });
    return card;
  }));
}

// Accessible lightbox with keyboard and touch-friendly previous/next controls.
const lightbox = document.createElement('div');
lightbox.className = 'lightbox';
lightbox.setAttribute('role', 'dialog');
lightbox.setAttribute('aria-modal', 'true');
lightbox.setAttribute('aria-label', 'Просмотр изображения');
lightbox.innerHTML = `
  <button class="lightbox__close" type="button" aria-label="Закрыть просмотр">×</button>
  <button class="lightbox__nav lightbox__nav--prev" type="button" aria-label="Предыдущее изображение">←</button>
  <figure class="lightbox__figure">
    <img alt="" src="">
    <figcaption class="lightbox__caption"><div><h2></h2><p></p><p class="lightbox__description"></p></div></figcaption>
  </figure>
  <button class="lightbox__nav lightbox__nav--next" type="button" aria-label="Следующее изображение">→</button>`;
document.body.append(lightbox);
const lightboxImg = lightbox.querySelector('img');
const lightboxTitle = lightbox.querySelector('h2');
const lightboxMeta = lightbox.querySelector('.lightbox__caption p');
const lightboxDescription = lightbox.querySelector('.lightbox__description');
let currentItem = null;
let lastFocused = null;
function openLightbox(item) {
  currentItem = item;
  lastFocused = document.activeElement;
  lightboxImg.src = item.image;
  lightboxImg.alt = item.title;
  lightboxTitle.textContent = item.title;
  lightboxMeta.textContent = `${item.game} · ${categoryNames[item.category]} · ${item.kind}`;
  lightboxDescription.textContent = item.description;
  lightbox.classList.add('is-open');
  document.body.classList.add('has-lightbox');
  lightbox.querySelector('.lightbox__close').focus();
}
function closeLightbox() {
  lightbox.classList.remove('is-open');
  document.body.classList.remove('has-lightbox');
  lightboxImg.src = '';
  currentItem = null;
  lastFocused?.focus?.();
}
function moveLightbox(direction) {
  if (!currentItem) return;
  const visibleItems = [...document.querySelectorAll('.art-card')].map((card) => artworks.find((item) => item.id === card.dataset.artId)).filter(Boolean);
  const source = visibleItems.length ? visibleItems : artworks;
  const index = source.findIndex((item) => item.id === currentItem.id);
  const next = source[(index + direction + source.length) % source.length];
  if (next) openLightbox(next);
}
lightbox.querySelector('.lightbox__close').addEventListener('click', closeLightbox);
lightbox.querySelector('.lightbox__nav--prev').addEventListener('click', () => moveLightbox(-1));
lightbox.querySelector('.lightbox__nav--next').addEventListener('click', () => moveLightbox(1));
lightbox.addEventListener('click', (event) => { if (event.target === lightbox) closeLightbox(); });
document.addEventListener('keydown', (event) => {
  if (!lightbox.classList.contains('is-open')) return;
  if (event.key === 'Escape') closeLightbox();
  if (event.key === 'ArrowLeft') moveLightbox(-1);
  if (event.key === 'ArrowRight') moveLightbox(1);
});

// Query-string deep links from homepage universe panels preselect the game filter.
const feedbackForm = document.querySelector('[data-feedback-form]');
feedbackForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  const status = feedbackForm.querySelector('[data-form-status]');
  if (!feedbackForm.checkValidity()) {
    feedbackForm.reportValidity();
    if (status) status.textContent = 'Проверьте обязательные поля и формат электронной почты.';
    return;
  }
  if (status) status.textContent = 'Проверка пройдена. Это демонстрационная форма: данные не отправлялись на сервер.';
  feedbackForm.reset();
});
