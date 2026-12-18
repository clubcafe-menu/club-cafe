function ccGoHome() {
  ccResetFilters(true);
  selected = cats.some(c => c.id === 'menus') ? 'menus' : cats[0]?.id;
  ccClearQuery();
  if (ccDialog.open) ccDialog.close();
  closeDetail();
  document.getElementById('mobileDetail').innerHTML = '';
  current = items[0] || menuItems[0] || offers[0];
  renderChips();
  renderProducts();
  showItem(current);
  chips.scrollTo({ left: 0, behavior: 'instant' });
  document.querySelector('.featured-items')?.scrollTo({ left: 0, behavior: 'instant' });
  document.querySelector('.extras-ticker')?.scrollTo({ left: 0, behavior: 'instant' });
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !document.querySelector('dialog[open]')) closeDetail();
});
renderChips();
renderProducts();
showItem(current);
if (typeof ccAlMountFilter === 'function')
  ccAlMountFilter({
    onChange: () => {
      renderProducts();
      if (window.ccRenderFeatured) window.ccRenderFeatured();
    },
    toList: ccScrollToList,
    openTable: () => window.ccOpenAllergens && window.ccOpenAllergens(),
  });

// Animations de la galerie.
(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const gallery = document.getElementById('products');
  const markImages = (root) => {
    root.querySelectorAll('img').forEach((img) => {
      if (img.dataset.fxBound) return;
      img.dataset.fxBound = '1';
      if (!img.complete) {
        img.classList.add('fx-image-loading');
        const finish = () => img.classList.remove('fx-image-loading');
        img.addEventListener('load', finish, { once: true });
        img.addEventListener('error', finish, { once: true });
      }
    });
  };
  const enhanceCards = () => {
    [...gallery.querySelectorAll('.product')].forEach((card, i) => {
      if (!reduced.matches) {
        card.style.setProperty('--fx-delay', Math.min(i, 5) * 18 + 'ms');
        card.classList.add('fx-enter');
      }
    });
    markImages(gallery);
  };
  new MutationObserver(enhanceCards).observe(gallery, { childList: true });
  enhanceCards();
  // L’indicateur de navigation suit la vue affichée.
  const home = document.getElementById('homeBtn'),
    categories = document.getElementById('menuBtn'),
    about = document.getElementById('aboutBtn');
  [home, categories, about].forEach((btn) =>
    btn.addEventListener('click', () => {
      [home, categories, about].forEach((b) => b.classList.toggle('active', b === btn));
    }),
  );
  const chips = document.getElementById('chips');
  chips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    [home, categories, about].forEach((b) => b.classList.toggle('active', b === categories));
  });
  const input = document.getElementById('search');
  input.addEventListener('input', () => {
    [home, categories, about].forEach((b) => b.classList.toggle('active', b === categories));
  });
})();

(() => {
  const box = document.getElementById('products');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;
  let slots = [];
  const car = () => !box.classList.contains('cc-grouped');
  function update() {
    raf = 0;
    if (!car()) return;
    const r = box.getBoundingClientRect();
    const mid = r.left + box.clientLeft + box.clientWidth / 2;
    // Mesurer le support fixe, jamais la carte déjà transformée.
    // Toutes les lectures précèdent les écritures pour éviter les recalculs en boucle.
    const values = slots.map((slot) => {
      const b = slot.getBoundingClientRect();
      const d = innerWidth >= 760 || reduced.matches || !b.width ? 0 : Math.min(1, Math.abs(b.left + b.width / 2 - mid) / (b.width * 1.1));
      return [(1 - d * 0.16).toFixed(3), (1 - d * 0.45).toFixed(3)];
    });
    slots.forEach((slot, i) => {
      const card = slot.firstElementChild;
      const [scale, opacity] = values[i];
      if (card.style.getPropertyValue('--s') !== scale) card.style.setProperty('--s', scale);
      if (card.style.getPropertyValue('--o') !== opacity) card.style.setProperty('--o', opacity);
    });
  }
  const req = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  function refresh() {
    slots = Array.from(box.querySelectorAll(':scope > .cc-carousel-slot'));
    if (car()) box.scrollTo({ left: 0, behavior: 'instant' });
    req();
  }
  box.addEventListener('scroll', req, { passive: true });
  addEventListener('resize', req, { passive: true });
  reduced.addEventListener?.('change', req);
  new MutationObserver(refresh).observe(box, { childList: true });
  refresh();
})();

// Les rails restent tactiles. Sur ordinateur, les flèches permettent aussi de les parcourir à la souris.
(() => {
  const large = matchMedia('(min-width:760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const [id,label] of [['chips','catégories'],['featuredItems','produits à découvrir']]) {
    const rail = document.getElementById(id);
    const wrap = document.createElement('div');
    wrap.className = 'cc-rail';
    rail.before(wrap);
    wrap.append(rail);
    function control(direction) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cc-rail-arrow ' + (direction < 0 ? 'prev' : 'next');
      b.setAttribute('aria-controls', id);
      b.setAttribute('aria-label', 'Faire défiler les ' + label + (direction < 0 ? ' vers la gauche' : ' vers la droite'));
      b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
      b.onclick = () => rail.scrollBy({left: direction * rail.clientWidth * 0.78, behavior:reduced.matches ? 'instant' : 'smooth'});
      wrap.append(b);
      return b;
    }
    const prev = control(-1), next = control(1);
    const update = () => {
      const wide = large.matches && rail.scrollWidth > rail.clientWidth + 2;
      prev.hidden = !wide || rail.scrollLeft <= 1;
      next.hidden = !wide || rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
    };
    rail.addEventListener('scroll', update, {passive:true});
    new MutationObserver(update).observe(rail, {childList:true});
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(rail);
    large.addEventListener?.('change', update);
    update();
  }
})();
