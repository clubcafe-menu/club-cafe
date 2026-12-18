let ccFav = new Set();
try {
  ccFav = new Set(JSON.parse(localStorage.getItem('cc-favorites') || '[]'));
} catch {}
let ccOnlyFav = false;
const ccTools = document.createElement('div');
ccTools.className = 'cc-tools';
document.getElementById('chips').after(ccTools);
const ccFavBtn = document.createElement('button');
ccFavBtn.textContent = '♡ Favoris';
ccFavBtn.setAttribute('aria-pressed', 'false');
document.querySelector('.brand-header').prepend(ccFavBtn);
ccFavBtn.classList.add('cc-header-action', 'cc-header-fav');
ccDetailSteps.push((html, p) =>
  html.replace(
    '<span class="outline" aria-hidden="true">♡</span>',
    `<button class="outline cc-fav" data-fav="${p.id}" aria-label="Favori" aria-pressed="${ccFav.has(p.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg></button>`,
  ),
);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fav]');
  if (!b) return;
  const id = +b.dataset.fav;
  ccFav.has(id) ? ccFav.delete(id) : ccFav.add(id);
  try {
    localStorage.setItem('cc-favorites', JSON.stringify([...ccFav]));
  } catch {}
  document.querySelectorAll('[data-fav="' + id + '"]').forEach((x) => {
    x.setAttribute('aria-pressed', ccFav.has(id));
  });
  if (ccOnlyFav) renderProducts();
});
window.ccReady = true;
ccFavBtn.onclick = () => {
  ccOnlyFav = !ccOnlyFav;
  ccFavBtn.setAttribute('aria-pressed', ccOnlyFav);
  renderProducts();
};

(() => {
  const nav = document.querySelector('.home .nav'),
    fav = document.getElementById('ccNavFav'),
    home = document.querySelector('.home'),
    hb = document.getElementById('homeBtn'),
    mb = document.getElementById('menuBtn'),
    ab = document.getElementById('aboutBtn');
  function sync() {
    const page = home.classList.contains('nav-page-open');
    const on = !page && ccOnlyFav;
    fav.classList.toggle('active', on);
    if (on) {
      mb.classList.remove('active');
      mb.removeAttribute('aria-current');
      hb.classList.remove('active');
      hb.removeAttribute('aria-current');
      fav.setAttribute('aria-current', 'page');
    } else {
      fav.removeAttribute('aria-current');
      if (!page) {
        const browsing = selected !== 'menus' || !!search.value || (ccTools.querySelector('select')?.value || 'all') !== 'all';
        hb.classList.toggle('active', !browsing);
        mb.classList.toggle('active', browsing);
        (browsing ? hb : mb).removeAttribute('aria-current');
        (browsing ? mb : hb).setAttribute('aria-current','page');
      }
    }
    const label = 'Favoris';
    if (fav.querySelector('span').textContent !== label) fav.querySelector('span').textContent = label;
  }
  fav.onclick = () => {
    if (home.classList.contains('nav-page-open')) document.querySelector('.club-page-back')?.click();
    if (!ccOnlyFav) { ccClearQuery(); ccResetFilters(); ccFavBtn.click(); }
    sync();
    document
      .getElementById('ccFavoritePanel')
      ?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
  };
  new MutationObserver(sync).observe(ccFavBtn, { attributes: true, attributeFilter: ['aria-pressed'] });
  new MutationObserver(sync).observe(home, { attributes: true, attributeFilter: ['class'] });
  nav.addEventListener('click', () => queueMicrotask(sync));
  sync();
})();
