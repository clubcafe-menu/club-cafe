let selected = window.ccFirstCategory || 'menus',
  current = items[0] || menuItems[0] || offers[0];
const chips = document.getElementById('chips'),
  products = document.getElementById('products'),
  search = document.getElementById('search');
function safe(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
const ccDefaultCatIcon = '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="2"/>';
const catPaths = {
  menus: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  offres: '<path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1"/>',
  cafes: '<path d="M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M2 22h19M7 6c-3-3 3-3 0-5M12 6c-3-3 3-3 0-5"/>',
  chaus: '<path d="M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 10h2a3 3 0 0 1 0 6h-2M2 22h19M7 6c-3-3 3-3 0-5M12 6c-3-3 3-3 0-5"/>',
  gourmands: '<path d="M4 7h16l-3 15H7L4 7ZM14 7l3-5h4M5 12h14"/><rect x="8" y="14" width="4" height="4" rx=".7" transform="rotate(-12 10 16)"/><rect x="13" y="17" width="3" height="3" rx=".5"/>',
  froids: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M6 5h12M6 19h12M10 3.5h4M6 15c4-7 8-7 12-4M6 17c4-7 8-7 12-4"/>',
  matin: '<path d="M3 16c1-8 6-12 12-11 4 1 6 4 6 8-1 5-7 8-12 7-3 0-5-2-6-4ZM9 9l3 3M15 7l2 4M6 14l4 2"/>',
  sales: '<path d="M3 11 12 4l9 7-9 9-9-9ZM6 13h12M9 16h6"/>',
  desserts: '<path d="M4 12c0-3 3-5 8-5s8 2 8 5v7H4v-7ZM4 13h16M8 4v3M12 3v4M16 4v3"/>',
  crepes: '<path d="M12 22 2 6Q12-2 22 6L12 22Z M4 9Q12 3 20 9 M7 11l2 1m5-3 2 1m-5 5 1 1"/>',
};
// Même transition depuis la barre horizontale et la page Catégories.
function ccSelectCategory(category) {
  ccResetFilters(true);
  ccClearQuery();
  selected = category;
}
function renderChips() {
  chips.innerHTML = cats
    .map(
      (c) =>
        `<button type="button" class="chip ${selected === c.id ? 'active' : ''}" data-cat="${c.id}" aria-pressed="${selected === c.id}"><span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24">${catPaths[c.id] || ccDefaultCatIcon}</svg></span><span>${safe(c.name)}</span></button>`,
    )
    .join('');
  chips.querySelectorAll('button').forEach(
    (b) =>
      (b.onclick = () => {
        ccSelectCategory(b.dataset.cat);
        renderChips();
        renderProducts();
        // même comportement que les sous-catégories : la liste monte à la même distance, que l'on soit en haut ou en bas
        requestAnimationFrame(ccScrollToList);
        const active = chips.querySelector('.active');
        if (active)
          active.scrollIntoView({
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
            block: 'nearest',
            inline: 'center',
          });
      }),
  );
}
function ccCards(list, carousel = false) {
  // les produits épuisés passent en fin de liste (ordre d'origine conservé dans chaque groupe)
  list = [...list.filter((p) => !p.soldout), ...list.filter((p) => p.soldout)];
  return list
    .map((p, i) =>
      p.cat === 'offres'
        ? `<button class="product offer-card${p.soldout ? ' soldout' : ''}" data-id="${p.id}" aria-label="Découvrir ${safe(p.name)}${p.soldout ? ' (épuisé)' : ''}">${p.soldout ? '<span class="soldout-badge">Épuisé</span>' : ''}<span class="offer-badge">✦ ${safe(p.badge)}</span><div class="offer-photos"><img src="${safe(ccThumb(p.img))}" alt="" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" width="144" height="144"><img src="${safe(ccThumb(p.second))}" alt="" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" width="144" height="144"></div><h3>${safe(p.name)}</h3><p>${safe(p.desc)}</p><span class="offer-bottom"><span class="price">${safe(p.price)}</span><span class="offer-view" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 19 5M6 5h13v13"/></svg></span></span><span class="offer-disclaimer">${ccIsDemo(p) ? 'Prix fictif · Démonstration' : p.official ? 'Offre officielle · Prix en café' : 'Prix à confirmer en café'}</span></button>`
        : `<button class="product${p.soldout ? ' soldout' : ''}" data-id="${p.id}" aria-label="Voir ${safe(p.name)}${p.soldout ? ' (épuisé)' : ''}">${p.soldout ? '<span class="soldout-badge">Épuisé</span>' : ''}<img src="${safe(ccThumb(p.img))}" alt="${safe(p.name)}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async" width="180" height="180"><span class="product-label">${p.cat === 'menus' ? 'Formule' : p.cat === 'cafes' ? 'Café' : p.cat === 'desserts' ? 'Pause sucrée' : p.cat === 'froids' ? 'Boisson fraîche' : 'À découvrir'}</span><h3>${safe(p.name)}</h3><p>${safe(p.desc)}</p><span class="price">${safe(p.price)}</span><span class="view" aria-hidden="true"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 19 5M6 5h13v13"/></svg></span></button>`,
    )
    .map((card) => carousel ? `<div class="cc-carousel-slot">${card}</div>` : card)
    .join('');
}
// Les offres marquées « exemple » restent signalées comme démonstrations.
function ccIsDemo(p) {
  return /exemple/i.test(String(p.badge || ''));
}
function ccNormalize(v) {
  return String(v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
/* Sous-catégories (Desserts, Salé).
   1) Si la colonne « sub » de la feuille Produits est remplie, les boutons viennent d'elle (nom du bouton = contenu de la cellule,
      ordre = ordre d'apparition dans la feuille). Un produit sans « sub » va dans un bouton « Autres » qui n'apparaît que si besoin.
   2) Tant que la colonne est vide, on utilise les règles ci-dessous (classement d'après le nom). */
const ccSubDefs = {
  desserts: [
    ['premium', 'Pâtisseries Premium'],
    ['muffins', 'Muffins'],
    ['gaufres', 'Les classiques'],
    ['donuts', 'Donuts'],
    ['cookies', 'Cookies'],
    ['verrines', 'Verrines'],
  ],
  chaus: [
    ['avec-cafe', 'Avec café'],
    ['sans-cafe', 'Sans café'],
  ],
  gourmands: [
    ['iced-ube', 'Iced Ube Latte'],
    ['smoothies', 'Smoothies'],
    ['frappe', 'Boissons frappées'],
    ['milkshake', 'Milkshake'],
    ['froides', 'Boissons froides'],
    ['cafes-glaces', 'Cafés glacés'],
    ['freshers', 'Freshers'],
  ],
  sales: [
    ['sandwichs', 'Sandwichs'],
    ['salades', 'Salades'],
    ['repas', 'Repas'],
  ],
};
const ccSubKey = (label) => ccNormalize(label).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Catégories à boutons fixes : les deux boutons sont toujours affichés (même vides), le produit va dans « Gaufres » ou « Crêpes »
const ccSubFixed = {
  crepes: [
    ['gaufres', 'Gaufres'],
    ['crepes', 'Crêpes'],
  ],
};
function ccSubByName(p) {
  const n = ccNormalize(p.name);
  if (p.cat === 'desserts') {
    if (/^muffin/.test(n)) return 'muffins';
    if (/^gaufre/.test(n)) return 'gaufres';
    if (/verrine/.test(n + ' ' + ccNormalize(p.desc))) return 'verrines'; // le mot « Verrine » est dans le nom OU la description
    if (/donut/.test(n)) return 'donuts';
    if (/cookie/.test(n)) return 'cookies';
    if (/(brownie|cinnamon|profiterole|carrot|fudge|cheesecake|flan|tiramisu|cake)/.test(n)) return 'premium';
    return 'autres';
  }
  if (p.cat === 'chaus') {
    // boissons chaudes : sans café d'abord (« matcha latte » et « ube latte » contiennent « latte »)
    if (/^(chocolat|matcha|ube|thes?\b|infusion)/.test(n)) return 'sans-cafe';
    if (/(espresso|decafeine|cortado|doppio|americano|cafe|latte|cappuccino|macchiato|mocha|ristretto|lungo)/.test(n)) return 'avec-cafe';
    return 'autres';
  }
  if (p.cat === 'gourmands') {
    const nd = n + ' ' + ccNormalize(p.desc);
    if (/^iced ube/.test(n)) return 'iced-ube';
    if (/^freshers/.test(ccNormalize(p.desc))) return 'freshers';
    if (/smoothie/.test(nd)) return 'smoothies';
    if (/^milkshake/.test(n)) return 'milkshake';
    if (/frapp/.test(n)) return 'frappe';
    if (/(macchiato|americano|espresso|cafe|latte|cappuccino|cortado)/.test(n) && /(glace|iced)/.test(n)) return 'cafes-glaces';
    return 'froides'; // jus, matcha glacé, chocolat glacé…
  }
  if (p.cat === 'sales') {
    if (/^(sandwich|wrap|tortilla|toaste|panini|baguette|croque|bagel)/.test(n)) return 'sandwichs';
    if (/^salade/.test(n)) return 'salades';
    return 'repas';
  }
  return 'all';
}
function ccSubUsesSheet(cat) {
  return items.some((p) => p.cat === cat && p.sub);
}
function ccSubOf(p) {
  if (ccSubFixed[p.cat]) {
    // colonne « sub » si elle dit Gaufre(s)/Crêpe(s), sinon d'après le nom ; tout le reste va dans « Crêpes »
    const k = p.sub ? ccSubKey(p.sub) : '';
    if (/^gaufre/.test(k)) return 'gaufres';
    if (/^crepe/.test(k)) return 'crepes';
    return /gaufre/.test(ccNormalize(p.name)) ? 'gaufres' : 'crepes';
  }
  if (ccSubUsesSheet(p.cat)) return p.sub ? ccSubKey(p.sub) : 'autres';
  return ccSubByName(p);
}
function ccSubTabs(cat) {
  if (ccSubFixed[cat]) return ccSubFixed[cat];
  if (!ccSubUsesSheet(cat)) {
    // mode « règles par nom » : on n'affiche que les boutons qui contiennent des produits, et un bouton « Autres »
    // apparaît si un produit ne correspond à aucune règle (sinon ce produit ne serait visible nulle part)
    const defs = (ccSubDefs[cat] || []).filter(([k]) => items.some((p) => p.cat === cat && ccSubByName(p) === k));
    if (defs.length && items.some((p) => p.cat === cat && ccSubByName(p) === 'autres')) defs.push(['autres', 'Autres']);
    return defs;
  }
  const tabs = [],
    seen = new Set();
  let other = false;
  items.forEach((p) => {
    if (p.cat !== cat) return;
    if (!p.sub) other = true;
    else if (!seen.has(ccSubKey(p.sub))) {
      seen.add(ccSubKey(p.sub));
      tabs.push([ccSubKey(p.sub), p.sub]);
    }
  });
  if (other) tabs.push(['autres', 'Autres']);
  return tabs;
}
// descend en douceur jusqu'au début de la liste des produits (sous la barre collante des catégories)
/* Barre collante (catégories + filtre) : la barre de filtre (Tous / Chaud…) est rangée dès qu'on descend ou qu'on touche une catégorie,
   et ne revient PAS en remontant un peu : seulement tout en haut de la page (ou si on la focalise au clavier). */
let ccBarKeepUntil = 0;
let ccBarPinned = false; // vrai après un clic sur une catégorie, jusqu'à ce qu'on soit redescendu puis remonté tout en haut
(() => {
  // la barre est créée plus bas dans ce fichier : on la cherche au moment du défilement
  let bar = null,
    lastY = window.scrollY,
    ticking = false;
  const getBar = () => bar || (bar = document.querySelector('.cc-sticky-controls'));
  const show = () => getBar()?.classList.remove('cc-bar-hidden');
  const update = () => {
    ticking = false;
    const b = getBar();
    if (!b) return;
    const y = Math.max(0, window.scrollY),
      dy = y - lastY;
    if (y >= 120) ccBarPinned = false; // la page a défilé : le masquage par défilement prend le relais
    if (Date.now() < ccBarKeepUntil || ccBarPinned) {
      // clic sur une catégorie / sous-catégorie (et défilement automatique vers la liste) : la barre de filtre reste rangée
      b.classList.add('cc-bar-hidden');
      lastY = y;
      return;
    }
    if (y < 120) show(); // tout en haut de la page uniquement
    else b.classList.add('cc-bar-hidden'); // dès qu'on est descendu : rangée, même en remontant un peu
    lastY = y;
  };
  addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  // clavier / lecteur d'écran : si un élément de la barre reçoit le focus, elle doit être visible
  document.addEventListener('focusin', (e) => {
    if (e.target.closest && e.target.closest('.cc-sticky-controls')) show();
  });
  window.ccShowStickyBar = show;
})();
function ccScrollToList() {
  // la rangée des catégories reste collée en haut : on place le début de la liste juste dessous.
  // Si un filtre d'allergènes est actif, on remonte jusqu'à son bandeau pour qu'il reste visible.
  const chipsBar = document.getElementById('chips');
  const subBar = document.getElementById('ccSubcats');
  const stuck = (chipsBar ? chipsBar.offsetHeight : 0) + (subBar && !subBar.hidden ? subBar.offsetHeight + 8 : 0);
  const offset = stuck + 16;
  const target = document.getElementById('ccAlNote') || document.getElementById('listTitle');
  const top = window.scrollY + target.getBoundingClientRect().top - offset;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  ccBarKeepUntil = Date.now() + 1400;
  ccBarPinned = true;
  document.querySelector('.cc-sticky-controls')?.classList.add('cc-bar-hidden'); // se range tout de suite, même si la page ne défile pas
  window.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
}
let ccSub = '',
  ccSubFor = '';
function ccRenderSubs(show, tabs) {
  const bar = document.getElementById('ccSubcats');
  if (!bar) return;
  if (!show || !tabs.length) {
    bar.hidden = true;
    return;
  }
  const sig = selected + '|' + tabs.map((t) => t.join(':')).join('|');
  if (bar.dataset.sig !== sig) {
    bar.dataset.sig = sig;
    bar.setAttribute('aria-label', 'Sous-catégories : ' + (cats.find((c) => c.id === selected)?.name || ''));
    bar.innerHTML = tabs
      .map(([id, label]) => `<button type="button" class="sub-tab" data-sub="${safe(id)}" aria-pressed="false">${safe(label)}</button>`)
      .join('');
    bar.scrollLeft = 0;
  }
  bar.querySelectorAll('.sub-tab').forEach((b) => {
    const on = b.dataset.sub === ccSub;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  bar.hidden = false;
}
document.getElementById('ccSubcats')?.addEventListener('click', (e) => {
  const b = e.target.closest('.sub-tab');
  if (!b) return;
  ccSub = b.dataset.sub;
  renderProducts();
  const bar = e.currentTarget;
  bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  ccScrollToList();
});
const ccAlOn = () => typeof ccAlIsActive === 'function' && ccAlIsActive();
function renderProducts() {
  let q = ccNormalize(search.value);
  const ccTabs = ccSubTabs(selected);
  if (ccSubFor !== selected || !ccTabs.some((t) => t[0] === ccSub)) {
    ccSubFor = selected;
    ccSub = ccTabs.length ? ccTabs[0][0] : ''; // changement de section : le premier bouton est sélectionné
  }
  let source =
    selected === 'menus' ? menuItems : selected === 'offres' ? offers : items.filter((p) => p.cat === selected);
  if (ccTabs.length) source = source.filter((p) => ccSubOf(p) === ccSub);
  let globalFilter = window.ccReady && window.ccFilterMatch && ccFilter !== 'all';
  let matches = (p) => !q || q.split(/\s+/).every((w) => ccNormalize(p.name + ' ' + p.desc).includes(w));
  let grouped = !!q || globalFilter;
  document.querySelector('.home').classList.toggle('cc-results', !!grouped || !!ccOnlyFav);
  ccRenderSubs(!grouped && !(window.ccReady && ccOnlyFav), ccTabs);
  let list = (
    grouped ? [...menuItems, ...items, ...offers].filter((p) => !globalFilter || window.ccFilterMatch(p)) : source
  ).filter(matches);
  // filtre « allergènes à éviter » : s'applique à la liste affichée (catégorie, recherche ou filtre global)
  let ccAlHidden = 0,
    ccAlUnknown = [];
  if (ccAlOn()) {
    const before = list;
    list = before.filter(ccAlPass); // confirmés sans l'allergène
    ccAlUnknown = before.filter((p) => !ccAllergenData(p).verified); // fiche non vérifiée : liste repliée, jamais mélangée
    ccAlHidden = before.length - list.length - ccAlUnknown.length; // contiennent l'allergène (ou des traces)
  }
  document.getElementById('listTitle').textContent =
    cats.find((c) => c.id === selected)?.name || selected;
  document.querySelector('.eyebrow').textContent =
    grouped ? 'Votre sélection' : selected === 'offres'
      ? 'Offres gourmandes'
      : selected === 'menus'
        ? 'Formules issues de la carte Club Café'
        : 'Faites-vous plaisir';
  document.querySelector('.headingNote').textContent = '';
  const title = document.getElementById('listTitle');
  if (globalFilter) title.textContent = 'Résultats : ' + ccFilters.find((f) => f[0] === ccFilter)[1];
  if (q) title.textContent = 'Résultats de recherche' + ' · ' + list.length;
  else if (globalFilter) title.textContent += ' · ' + list.length;
  let favPanel = document.getElementById('ccFavoritePanel');
  if (window.ccReady && ccOnlyFav) {
    if (!favPanel) {
      favPanel = document.createElement('section');
      favPanel.id = 'ccFavoritePanel';
      title.before(favPanel);
    }
    let saved = ccAll.filter((p) => ccFav.has(p.id));
    favPanel.innerHTML =
      '<h2 class="sectiontitle">' +
      'Mes favoris' +
      '</h2>' +
      (saved.length
        ? ccGroups(saved)
        : '<p class="empty cc-empty">' +
          'Aucun favori enregistré. Touchez le cœur dans la fiche d’un produit pour le retrouver ici.' +
          '</p><button class="cc-return" type="button">' +
          'Retour à la carte' +
          '</button>');
    favPanel.querySelector('.cc-return')?.addEventListener('click', () => {
      ccResetFilters(true);
      renderProducts();
    });
    ccBindCards(favPanel);
  } else favPanel?.remove();
  products.classList.toggle('offers-grid', !grouped && selected === 'offres');
  products.innerHTML = list.length
    ? grouped
      ? ccGroups(list)
      : ccCards(list, true)
    : ccAlOn()
      ? '<p class="empty cc-empty">Aucun produit confirmé sans ces allergènes dans cette vue.</p>'
      : !grouped && ccSubFixed[selected]
        ? '<p class="empty cc-empty">Aucun produit pour le moment.</p>'
        : '<p class="empty cc-empty">Aucun produit trouvé. Essayez une autre recherche.</p>';
  products.classList.toggle('cc-grouped', !!grouped);
  ccBindCards(products);
  if (typeof ccAlSetNote === 'function') {
    ccAlSetNote(ccAlHidden, ccAlUnknown.length);
    ccAlSetUnknown(ccAlUnknown);
  }
  if (window.ccAlSync) window.ccAlSync();
}
function ccBindCards(root) {
  root.querySelectorAll('.product').forEach(
    (b) =>
      (b.onclick = () =>
        showItem(
          [...menuItems, ...items, ...offers].find((p) => p.id === Number(b.dataset.id)),
          true,
        )),
  );
}
function ccGroups(list) {
  return cats
    .map((c) => {
      let group = list.filter((p) => p.cat === c.id);
      return group.length
        ? `<section class="cc-result-group"><h3>${safe(c.name)}</h3><div class="products ${c.id === 'offres' ? 'offers-grid' : ''}">${ccCards(group)}</div></section>`
        : '';
    })
    .join('');
}
function ccResetFilters(closeFavorites = false) {
  if (!window.ccReady) return;
  if (closeFavorites) {
    ccOnlyFav = false;
    ccFavBtn.setAttribute('aria-pressed', 'false');
  }
  if (window.ccFilterMatch) {
    ccFilter = 'all';
    ccSelect.value = 'all';
  }
}
