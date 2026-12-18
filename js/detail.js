const ccDetailSteps = [];
function detailHTML(p, m = false) {
  return ccDetailSteps.reduce((html, step) => step(html, p, m), ccDetailBase(p, m));
}
function ccDetailBase(p, mobile = false) {
  return `<div class="detailtop"><div class="detailactions"><button class="outline" data-back aria-label="Retour"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg></button><span class="outline" aria-hidden="true">♡</span></div><img class="heroimage" src="${safe(p.img || photo.capp)}" alt="${safe(p.name)}" decoding="async" fetchpriority="high"></div><div class="detailbody"><span class="tag">${p.cat === 'offres' && ccIsDemo(p) ? '✦ Offre de démonstration' : '✦ Club Café'}</span><div class="detailheading"><h1>${safe(p.name)}</h1><span class="pricepill">${safe(p.price)}</span></div><div class="detail-divider"></div><p class="detail-intro">Une pause à savourer</p><h2>À découvrir</h2><p class="description">${safe(p.detail)}</p><div class="specs">${p.extra ? `<span class="spec">${safe(p.extra)}</span>` : ''}<span class="spec">${safe(cats.find((c) => c.id === p.cat)?.name || '')}</span></div><p class="footerline">${p.cat === 'offres' && ccIsDemo(p) ? 'Offre fictive : composition et prix uniquement illustratifs.' : 'Noms et recettes d’après les cartes Club Café. Photos illustratives non contractuelles ; allergènes, disponibilité et tarifs à confirmer en café.'}</p></div>`;
}
let ccReturnFocus = null;
// Toucher fiable : agit dès que le doigt se lève (sans attendre « click », qui peut être perdu si le doigt bouge un peu
// ou si l'écran s'anime), et évite le double déclenchement avec le click qui suit.
let ccLastFastTap = 0; // global : le click qui suit peut tomber sur le NOUVEAU bouton si l'écran a été re-rendu entre-temps
function ccFastTap(el, fn) {
  let sx = 0,
    sy = 0,
    down = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    down = true;
    sx = e.clientX;
    sy = e.clientY;
  });
  el.addEventListener('pointercancel', () => {
    down = false;
  });
  // Empêche les événements souris/click « de compatibilité » d'atterrir sur l'élément qui apparaît sous le bouton une fois l'écran fermé
  el.addEventListener('touchend', (e) => {
    if (Date.now() - ccLastFastTap < 500 && e.cancelable) e.preventDefault();
  });
  el.addEventListener('pointerup', (e) => {
    if (!down) return;
    down = false;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > 14) return;
    ccLastFastTap = Date.now();
    fn();
  });
  el.addEventListener('click', (e) => {
    e.preventDefault();
    if (Date.now() - ccLastFastTap < 600) return;
    fn();
  });
}
// Le « click » synthétique qui suit un toucher rapide tombait sur l'élément situé SOUS le bouton qui vient de disparaître
// (ex. la loupe de recherche sous « Retour à la carte ») et ouvrait le clavier : on l'annule en phase de capture.
let ccLastPointerDown = 0;
document.addEventListener('pointerdown', () => (ccLastPointerDown = Date.now()), true);
document.addEventListener(
  'click',
  (e) => {
    // seulement si aucun NOUVEAU toucher n'a commencé depuis le toucher rapide (sinon c'est un vrai clic)
    if (Date.now() - ccLastFastTap < 500 && ccLastPointerDown <= ccLastFastTap && e.isTrusted && !e.target.closest('[data-back], .club-page-back')) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true,
);
const ccShell = document.querySelector('.shell');
// Pendant l'ouverture d'une fiche produit, tout le fond est inerte SAUF la barre de navigation du bas (elle reste cliquable).
function ccSetBackgroundInert(value) {
  ccShell.querySelectorAll('.home > :not(.nav)').forEach((el) => {
    el.inert = value;
  });
}
function showItem(p, openDialog = false) {
  if (!p) return;
  current = p;
  const m = document.getElementById('mobileDetail');
  if (openDialog) {
    const wasOpen = m.classList.contains('open'); // fiche déjà ouverte : on change de produit sans rejouer l'animation d'entrée
    if (!wasOpen) ccReturnFocus = document.activeElement;
    m.innerHTML = detailHTML(p, true);
    ccFastTap(m.querySelector('[data-back]'), () => {
      // Retour d'une seule étape : produit précédent, ou fermeture de la fiche (immédiat, sans attendre popstate)
      if (window.ccBack) window.ccBack();
      else closeDetail();
    });
    m.classList.add('open');
    m.removeAttribute('aria-hidden');
    m.inert = false;
    ccSetBackgroundInert(true);
    document.body.style.overflow = 'hidden';
    m.scrollTop = 0;
    m.querySelector('[data-back]').focus({ preventScroll: true });
    if (wasOpen) {
      // changement de produit dans une fiche déjà ouverte : la fiche remonte tout en haut d'un coup (parfois > 1000 px).
      // Un fondu très court (sans déplacement) cache ce saut, au lieu de rejouer l'animation d'entrée complète.
      m.classList.remove('fx-detail-enter');
      if (m.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        [...m.children].forEach((c) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }));
    } else enhanceDetailMotion(m);
  }
}
// Apparition douce d'un élément (fondu, avec léger glissement vers le haut si lift = true). Sans effet si l'utilisateur réduit les animations.
function ccFadeIn(node, lift) {
  if (!node || !node.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  node.animate(
    lift
      ? [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }]
      : [{ opacity: 0 }, { opacity: 1 }],
    { duration: lift ? 300 : 220, easing: 'cubic-bezier(0.22, 0.8, 0.22, 1)' },
  );
}
function enhanceDetailMotion(node) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  node.classList.remove('fx-detail-enter');
  void node.offsetWidth;
  requestAnimationFrame(() => node.classList.add('fx-detail-enter'));
}
function closeDetail(restoreFocus = true) {
  const m = document.getElementById('mobileDetail');
  if (!m.classList.contains('open')) return;
  m.classList.remove('open');
  ccSetBackgroundInert(false);
  document.body.style.overflow = '';
  if (restoreFocus) {
    // On rend le focus à l'élément d'origine, mais JAMAIS à la barre de recherche (elle s'ouvrait toute seule
    // quand l'élément d'origine avait disparu, par ex. après retrait d'un favori).
    const t = ccReturnFocus;
    if (t && t.isConnected && t !== search && !t.closest('.search, #ccSearchSuggestions')) t.focus({ preventScroll: true });
    else if (m.contains(document.activeElement) || document.activeElement === search) document.activeElement.blur();
  } else if (m.contains(document.activeElement)) document.activeElement.blur();
  m.inert = true;
  m.setAttribute('aria-hidden', 'true');
  ccReturnFocus = null;
}
document.addEventListener('keydown', (e) => {
  const m = document.getElementById('mobileDetail');
  if (!m.classList.contains('open') || document.querySelector('dialog[open]')) return;
  if (e.key !== 'Tab') return;
  const controls = [...m.querySelectorAll('button:not([disabled]),a[href],input,[tabindex="0"]')].filter(
    (x) => x.getClientRects().length,
  );
  if (!controls.length) {
    e.preventDefault();
    return;
  }
  const first = controls[0],
    last = controls.at(-1);
  if (e.shiftKey && (document.activeElement === first || !m.contains(document.activeElement))) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (document.activeElement === last || !m.contains(document.activeElement))) {
    e.preventDefault();
    first.focus();
  }
});

const ccAll = [...menuItems, ...items, ...offers];
ccDetailSteps.push((html, p) => html.replace('<p class="footerline">', ccAllergenDetail(p) + '<p class="footerline">'));

ccDetailSteps.push((html, p) => {
  let picks = [];
  if (Array.isArray(p.pair) && p.pair.length) {
    // choix manuel : colonne « pair » de la feuille produits (ids séparés par des virgules)
    picks = p.pair.map((id) => ccAll.find((x) => x.id === id)).filter((x) => x && x.id !== p.id).slice(0, 4);
  } else {
    // automatique : un produit par catégorie différente (indépendant des noms de catégories)
    const byCat = new Map();
    items.forEach((x) => {
      if (x.id === p.id || x.cat === p.cat || !x.name) return;
      if (!byCat.has(x.cat)) byCat.set(x.cat, []);
      byCat.get(x.cat).push(x);
    });
    picks = [...byCat.values()].map((list) => list[p.id % list.length]).slice(0, 3);
  }
  if (!picks.length) return html; // rien à proposer : la section n'est pas affichée
  return html.replace(
    '<p class="footerline">',
    `<section class="cc-extra"><h3>Suggestions gourmandes</h3><div class="cc-pairs">${picks.map((x) => `<button type="button" data-pair="${x.id}"${x.soldout ? ' class="soldout"' : ''}>${x.soldout ? '<span class="soldout-badge">Épuisé</span>' : ''}<img loading="lazy" decoding="async" src="${safe(ccThumb(x.img))}" alt=""><span>${safe(x.name)}</span></button>`).join('')}</div></section><p class="footerline">`,
  );
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pair]');
  if (b)
    showItem(
      ccAll.find((x) => x.id === +b.dataset.pair),
      true,
    );
});

const ccDialog = document.createElement('dialog');
ccDialog.className = 'cc-photo-dialog';
ccDialog.setAttribute('aria-label', 'Photo du produit');
ccDialog.innerHTML = '<button type="button">×</button><img alt=""><p></p>';
document.body.append(ccDialog);
ccDialog.querySelector('button').onclick = () => ccDialog.close();
ccDialog.addEventListener('click', (e) => {
  if (e.target === ccDialog) ccDialog.close();
});
function ccZoom(img) {
  ccDialog.querySelector('img').src = img.currentSrc || img.src;
  ccDialog.querySelector('img').alt = img.alt;
  ccDialog.querySelector('p').textContent = img.alt;
  ccDialog.querySelector('button').setAttribute('aria-label', 'Fermer');
  ccDialog.showModal();
}
document.addEventListener('click', (e) => {
  if (e.target.matches('.heroimage')) ccZoom(e.target);
});
document.addEventListener('keydown', (e) => {
  if (e.target.matches('.heroimage') && ['Enter', ' '].includes(e.key)) {
    e.preventDefault();
    ccZoom(e.target);
  }
});
function ccPhotoAccess() {
  document.querySelectorAll('.heroimage').forEach((x) => {
    x.tabIndex = 0;
    x.setAttribute('role', 'button');
  });
}
let ccPhotoRaf = 0;
new MutationObserver(() => {
  if (!ccPhotoRaf)
    ccPhotoRaf = requestAnimationFrame(() => {
      ccPhotoRaf = 0;
      ccPhotoAccess();
    });
}).observe(document.body, { childList: true, subtree: true });
ccPhotoAccess();

// Tailles : colonnes « price_m » et « price_l » de la feuille Produits (ex. 4,10 ou 4.10 ou 4,10 €).
// Une seule colonne remplie = un seul bouton ; les deux vides = pas de choix de taille.
const ccParsePrice = (v) => {
  const m = /(\d+(?:[.,]\d{1,2})?)/.exec(String(v == null ? '' : v));
  const n = m ? Number(m[1].replace(',', '.')) : NaN;
  return n > 0 ? n : null;
};
const ccSizeMoney = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
ccDetailSteps.push((html, p) => {
  const prices = {};
  const m = ccParsePrice(p.price_m),
    l = ccParsePrice(p.price_l);
  if (m) prices.M = m;
  if (l) prices.L = l;
  if (!Object.keys(prices).length) return html;
  const sizes = Object.keys(prices);
  const chosen = sizes.includes('M') ? 'M' : sizes[0];
  const labels = { M: 'Moyen', L: 'Grand' };
  const section = `<section class="cc-sizes"><h2>Choisissez votre taille</h2><div class="cc-size-grid" role="group" aria-label="Tailles">${sizes.map((k) => `<button type="button" class="cc-size" aria-pressed="${k === chosen}" data-size-price="${prices[k]}"><strong>${k}</strong><span>${labels[k]}</span><b>${ccSizeMoney(prices[k])}</b></button>`).join('')}</div><p class="cc-size-note">Tailles et prix à confirmer en café</p></section>`;
  return html
    .replace(/(<span class="pricepill">)[^<]*(<\/span>)/, `$1${ccSizeMoney(prices[chosen])}$2`)
    .replace('<div class="detail-divider"></div>', section + '<div class="detail-divider"></div>');
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('.cc-size');
  if (!b) return;
  const panel = b.closest('.detailbody');
  panel.querySelectorAll('.cc-size').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  panel.querySelector('.pricepill').textContent = ccSizeMoney(Number(b.dataset.sizePrice));
});
