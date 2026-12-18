(() => {
  const box = document.getElementById('featuredItems');
  if (!box) return;
  const section = box.closest('.featured-collection');
  const small = matchMedia('(max-width:759px)');
  function positionFeatured() {
    if (small.matches) document.getElementById('ccBoutique').before(section);
    else document.querySelector('.eyebrow').before(section);
  }
  positionFeatured();
  small.addEventListener?.('change', positionFeatured);
  window.ccRenderFeatured = () => {
    const all = [...items, ...menuItems, ...offers];
    let picks = all.filter((p) => p.featured);
    // numéros dans la colonne « featured » (1, 2, 3…) : ordre de la bande ; sans numéro, à la suite dans l'ordre de la feuille
    picks = picks
      .map((p, i) => [p, i])
      .sort((a, b) => (a[0].featuredOrder || 1e9) - (b[0].featuredOrder || 1e9) || a[1] - b[1])
      .map((x) => x[0]);
    if (!picks.length) {
      // 1) sélection d'origine, retrouvée par id puis par nom (les ids changent quand la feuille Google est mise à jour)
      const names = ['matcha latte', 'ube latte', 'matcha glacé', 'iced ube latte classique'];
      const norm = (t) => String(t || '').toLowerCase().trim();
      picks = [311, 312, 322, 400]
        .map((id, i) => all.find((p) => p.id === id) || all.find((p) => norm(p.name) === names[i]))
        .filter(Boolean);
      // 2) sinon : les premiers produits de boissons / gourmandises, pour que la bande ne disparaisse jamais
      if (!picks.length) {
        const pool = items.filter((p) => p.name && p.img);
        const pref = pool.filter((p) => ['gourmands', 'froids', 'cafes'].includes(p.cat));
        picks = (pref.length >= 4 ? pref : pool).slice(0, 6);
      }
    }
    if (ccAlOn()) picks = picks.filter(ccAlPass);
    box.innerHTML = '';
    const sec = box.closest('.featured-collection');
    if (sec) sec.hidden = !picks.length;
    for (const p of picks) {
      const b = document.createElement('button');
      b.type = 'button';
      const img = document.createElement('img');
      img.loading = box.childElementCount < 3 ? 'eager' : 'lazy';
      img.decoding = 'async';
      img.src = ccThumb(p.img);
      img.alt = '';
      const label = document.createElement('span');
      label.textContent = p.name;
      b.append(img, label);
      if (p.soldout) {
        b.classList.add('soldout');
        const sb = document.createElement('span');
        sb.className = 'soldout-badge';
        sb.textContent = 'Épuisé';
        b.append(sb);
      }
      b.onclick = () => showItem(p, true);
      box.append(b);
    }
  };
  window.ccRenderFeatured();
})();

(function () {
  const goods = [];
  const shop = document.getElementById('ccBoutique');
  const dialog = document.createElement('dialog');
  dialog.className = 'cc-shop-dialog';
  dialog.setAttribute('aria-label', 'Détails de la boutique');
  document.body.append(dialog);
  if (window.ccWatchShopDialog) window.ccWatchShopDialog(dialog);
  function draw() {
    shop.hidden = goods.length === 0;
    if (shop.hidden) { shop.replaceChildren(); return; }
    shop.innerHTML = `<header class="cc-shop-head"><small>L’UNIVERS CLUB CAFÉ</small><h2>La Boutique</h2><p>Prolongez l’expérience Club Café chez vous.</p><div class="cc-shop-indicators" role="group" aria-label="Pages de la boutique"></div></header><div class="cc-shop-track">${goods.map((g, i) => `<button type="button" class="cc-shop-card" data-shop="${i}"><img src="${safe(ccThumb(g.img))}" alt="${g.fr}" loading="lazy" decoding="async"><span class="cc-shop-copy"><strong>${g.fr}</strong><small>${g.desc}</small><span class="cc-shop-price">${g.price}<i aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 19 5M6 5h13v13"/></svg></i></span></span></button>`).join('')}</div>`;
    const track = shop.querySelector('.cc-shop-track'),
      dots = shop.querySelector('.cc-shop-indicators');
    let stops = [];
    function update() {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      const pos = track.scrollLeft;
      let active = 0;
      stops.forEach((v, i) => {
        if (Math.abs(v - pos) < Math.abs(stops[active] - pos)) active = i;
      });
      Array.from(dots.children).forEach((b, i) => b.setAttribute('aria-current', String(i === active)));
    }
    function layout() {
      const max = Math.max(0, track.scrollWidth - track.clientWidth);
      if (!track.clientWidth) return;
      const cards = Array.from(track.children);
      const step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : track.clientWidth;
      const per = Math.max(1, Math.floor(track.clientWidth / step));
      stops = [0];
      for (let i = per; i < cards.length; i += per) {
        const v = Math.min(max, cards[i].offsetLeft - cards[0].offsetLeft);
        if (v - stops[stops.length - 1] > 2) stops.push(v);
      }
      if (max - stops[stops.length - 1] > 2) stops.push(max);
      dots.innerHTML = stops
        .map((v, i) => `<button type="button" aria-label="Page ${i + 1}" aria-current="false"></button>`)
        .join('');
      Array.from(dots.children).forEach(
        (b, i) =>
          (b.onclick = () =>
            track.scrollTo({
              left: stops[i],
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
            })),
      );
      update();
    }
    track.addEventListener('scroll', update, { passive: true });
    if (shop._dotObserver) shop._dotObserver.disconnect();
    if ('ResizeObserver' in window) {
      shop._dotObserver = new ResizeObserver(layout);
      shop._dotObserver.observe(track);
    } else window.addEventListener('resize', layout, { passive: true });
    layout();
  }
  shop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop]');
    if (!b) return;
    const g = goods[+b.dataset.shop];
    dialog.innerHTML = `<button type="button" aria-label="Fermer">×</button><img src="${safe(g.img)}" alt="${g.fr}"><h2>${g.fr}</h2><strong>${g.price}</strong><p>${g.desc}</p><p>Disponibilité à confirmer en café.</p>`;
    dialog.querySelector('button').onclick = () => dialog.close();
    dialog.showModal();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  function useShop(list) {
    goods.length = 0;
    for (const g of list || []) {
      goods.push({ fr: safe(g.fr), desc: safe(g.desc || ''), price: safe(g.price || ''), img: g.img || photo.capp });
    }
  }
  window.ccSetShopGoods = (list) => {
    useShop(list);
    draw();
  };
  if (window.ccShopData) useShop(window.ccShopData);
  draw();
})();
