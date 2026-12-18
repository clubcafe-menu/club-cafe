(() => {
  const b = document.getElementById('scrollTopClub');
  if (!b) return;
  const update = () => {
    b.hidden = window.scrollY < 450 || document.getElementById('mobileDetail').classList.contains('open');
  };
  window.addEventListener('scroll', update, { passive: true });
  new MutationObserver(update).observe(document.getElementById('mobileDetail'), {
    attributes: true,
    attributeFilter: ['class'],
  });
  b.onclick = () =>
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  update();
})();

(() => {
  const home = document.querySelector('.home'),
    page = document.getElementById('clubNavPage'),
    hb = document.getElementById('homeBtn'),
    mb = document.getElementById('menuBtn'),
    ab = document.getElementById('aboutBtn');
  const motion = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  function active(btn) {
    [hb, mb, ab].forEach((b) => {
      b.classList.toggle('active', b === btn);
      if (b === btn) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
  }
  function top() {
    window.scrollTo({ top: 0, behavior: motion() });
  }
  let subFromInfo = false; // « Allergènes » ouvert depuis « Infos » : le retour revient à « Infos » (une seule étape)
  function closePage() {
    subFromInfo = false;
    home.classList.remove('nav-page-open');
    page.innerHTML = '';
    active(hb);
    // la carte réapparaît en fondu au lieu de surgir d'un coup
    [...home.children].filter((c) => !c.matches('.nav')).forEach((c) => ccFadeIn(c, false));
  }
  function openPage(html, btn) {
    const alreadyOpen = home.classList.contains('nav-page-open');
    page.innerHTML = html;
    home.classList.add('nav-page-open');
    active(btn);
    // la carte est masquée : on se place en haut tout de suite (plus de défilement visible sous la nouvelle page), puis la page apparaît en douceur
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    ccFadeIn(page, !alreadyOpen);
    ccFastTap(page.querySelector('.club-page-back'), () => {
      if (subFromInfo && window.ccSubBack) return window.ccSubBack();
      closePage();
      top();
    });
  }
  const back = '<button type="button" class="club-page-back">← Retour à la carte</button>';
  // « Accueil » : retour complet au tout début, depuis n'importe quelle page (fiche produit, catégorie, recherche, favoris, infos…)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const toStart = () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    chips.scrollTo({ left: 0, behavior: 'instant' });
    products.scrollTo({ left: 0, behavior: 'instant' });
    document.querySelector('.featured-items')?.scrollTo({ left: 0, behavior: 'instant' });
  };
  hb.onclick = () => {
    closePage();
    ccGoHome();
    toStart();
    // le navigateur peut restaurer l'ancienne position après la fermeture de la fiche : on remet le haut juste après
    requestAnimationFrame(toStart);
    setTimeout(toStart, 120);
    setTimeout(toStart, 400);
  };
  window.ccOpenCategories = () => mb.onclick();
  mb.onclick = () => {
    openPage(
      back +
        '<h1 class="club-page-title">Catégories</h1><p class="club-page-note">Choisissez votre envie du moment.</p><div class="club-cat-grid">' +
        cats
          .map(
            (c) =>
              `<button type="button" data-category="${c.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${catPaths[c.id] || ccDefaultCatIcon}</svg><span>${safe(c.name)}</span><small>${(c.id === 'menus' ? menuItems : c.id === 'offres' ? offers : items.filter((p) => p.cat === c.id)).length} produits</small></button>`,
          )
          .join('') +
        '</div>',
      mb,
    );
    page.querySelectorAll('[data-category]').forEach(
      (b) =>
        (b.onclick = () => {
          ccSelectCategory(b.dataset.category);
          window.ccPageToCat = true; // l'entrée d'historique de la page « Catégories » devient « catégorie choisie »
          closePage();
          renderChips();
          renderProducts();
          active(mb);
          requestAnimationFrame(() => {
            document.getElementById('listTitle').scrollIntoView({ behavior: motion(), block: 'center' });
            chips.querySelector('.active')?.scrollIntoView({ behavior: motion(), block: 'nearest', inline: 'center' });
          });
        }),
    );
  };
  function openAllergens() {
    const fromInfo = home.classList.contains('nav-page-open') && !!page.querySelector('.club-info');
    if (fromInfo && window.ccPushSub) window.ccPushSub();
    openPage(back + '<h1 class="club-page-title">Allergènes</h1><p class="club-page-note">Consultez les informations de notre carte.</p>', ab);
    // Ajouter le contenu sans recréer le bouton Retour déjà lié.
    const mount = document.createElement('div'); page.append(mount); ccMountAllergens(mount);
    subFromInfo = fromInfo;
  }
  window.ccOpenAllergens = openAllergens; // le bouton de l'accueil ouvre maintenant le filtre ; le tableau reste accessible depuis le filtre, la fiche produit et « Infos »
  page.addEventListener('click', e => { if (e.target.closest('[data-cc-allergens]')) openAllergens(); });
  // Bouton « Voir le tableau des allergènes » dans la fiche produit : on ferme la fiche, puis on ouvre le tableau
  // une fois l'historique du bouton « retour » resynchronisé (sinon l'ouverture de la page et la fermeture de la fiche se marchent dessus).
  document.addEventListener('click', e => {
    if (!e.target.closest('#mobileDetail [data-cc-allergens]')) return;
    closeDetail(false);
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      removeEventListener('popstate', go);
      setTimeout(openAllergens, 0);
    };
    addEventListener('popstate', go);
    setTimeout(go, 250);
  });
  // Lien « Laisser un avis Google » : à remplir avec le lien d'avis du café (voir explications). Vide = la carte n'apparaît pas.
  const ccReviewUrl = 'https://search.google.com/local/writereview?placeid=ChIJpZXcB0f15kcReG6Zc9onsis';
  window.ccReviewUrl = ccReviewUrl;
  const ccReviewCard = /^https:\/\//.test(ccReviewUrl)
    ? `<a class="cc-gbtn" href="${ccReviewUrl}" target="_blank" rel="noopener noreferrer" aria-label="Donnez votre avis sur Google"><img class="cc-gbtn-logo" src="images/logo.png" alt="Club Café" width="885" height="328"><span class="cc-gbtn-sep" aria-hidden="true"></span><svg class="cc-gbtn-g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg><span class="cc-gbtn-txt"><small>Donnez votre avis sur</small><strong>Google</strong><span class="cc-gbtn-stars" aria-hidden="true">★★★★★</span></span><svg class="cc-gbtn-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a>`
    : '';
  window.ccReviewCardHTML = ccReviewCard;
  const openInfo = () => {
    subFromInfo = false;
    openPage(
      back +
        `<h1 class="club-page-title">Infos pratiques</h1><p class="club-page-note">Votre café Club Café</p><div class="club-info">${ccReviewCard}<a class="cc-gbtn cc-igbtn" href="https://www.instagram.com/clubcafefr/" target="_blank" rel="noopener noreferrer" aria-label="Suivez-nous sur Instagram, @clubcafefr"><span class="cc-igbtn-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="0.6" fill="#fff"/></svg></span><span class="cc-gbtn-txt"><small>Suivez-nous sur Instagram</small><strong>@clubcafefr</strong></span><svg class="cc-gbtn-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a><article><h3>Horaires d’ouverture</h3><ul class="club-hours"><li><span>Lundi – Samedi</span><b>08h30 – 20h00</b></li><li><span>Dimanche</span><b>09h30 – 19h00</b></li></ul></article><article><h3>Adresse</h3><p>Rue de la Croix des Maheux<br>95000 Cergy</p><a class="club-maplink" href="https://www.google.com/maps/search/?api=1&amp;query=Club%20Caf%C3%A9%20Cergy&amp;query_place_id=ChIJpZXcB0f15kcReG6Zc9onsis" target="_blank" rel="noopener noreferrer">Ouvrir dans Google Maps <span aria-hidden="true">→</span></a></article><article><h3>Allergènes</h3><p>Pour toute allergie ou intolérance, demandez les informations à notre équipe avant de consommer.</p><button type="button" class="cc-al-entry" data-cc-allergens>Consulter le tableau des allergènes →</button></article><article><h3>Notre carte digitale</h3><p>Photos illustratives. Disponibilité et tarifs à confirmer en café. Aucun achat ni commande en ligne.</p></article></div>`,
      ab,
    );
  };
  ab.onclick = openInfo;
  window.ccReopenInfo = openInfo;
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && home.classList.contains('nav-page-open')) closePage();
  });
  active(hb);
})();

document.querySelector('.home .nav').addEventListener(
  'click',
  function (e) {
    if (e.target.closest('button')) closeDetail();
  },
  true,
);

/* Geste « retour » (Android / Samsung) : ferme seulement l’écran ouvert au lieu de quitter la page. */
(() => {
  const md = document.getElementById('mobileDetail'),
    home = document.querySelector('.home');
  const stack = [],
    trail = [];
  let skip = 0,
    skipTimer = 0,
    popping = false;
  // history.go() est asynchrone : si popstate n'arrive jamais, on ne doit pas rester bloqué avec skip > 0
  const goBack = (n) => {
    skip++;
    clearTimeout(skipTimer);
    skipTimer = setTimeout(() => (skip = 0), 500);
    history.go(-n);
  };
  // Sous-étape « Allergènes » depuis « Infos » : une entrée d'historique de plus, pour revenir à « Infos »
  window.ccPushSub = () => {
    stack.push('sub');
    history.pushState({ cc: 'sub' }, '');
  };
  window.ccSubBack = () => {
    if (stack[stack.length - 1] === 'sub') {
      stack.pop();
      goBack(1);
    }
    window.ccReopenInfo();
  };
  const baseShow = showItem;
  showItem = function (p, open) {
    if (open && md.classList.contains('open') && p && current && current.id !== p.id) {
      trail.push(current.id);
      stack.push('nav');
      history.pushState({ cc: 'nav' }, '');
    }
    return baseShow.apply(this, arguments);
  };
  const is = {
    detail: () => md.classList.contains('open'),
    page: () => home.classList.contains('nav-page-open'),
    dialog: () => ccDialog.open,
    shop: () => !!document.querySelector('dialog.cc-shop-dialog[open]'),
    al: () => !!document.querySelector('dialog.cc-alf-dialog[open]'),
    fb: () => !!document.querySelector('dialog.cc-fb-dialog[open]'),
    wl: () => !!document.querySelector('dialog.cc-welcome-dialog[open]'),
    fav: () => ccOnlyFav && !home.classList.contains('nav-page-open'),
  };
  const shut = {
    detail: () => closeDetail(),
    page: () => document.querySelector('.club-page-back')?.click(),
    dialog: () => ccDialog.close(),
    shop: () => document.querySelector('dialog.cc-shop-dialog[open]')?.close(),
    al: () => document.querySelector('dialog.cc-alf-dialog[open]')?.close(),
    fb: () => document.querySelector('dialog.cc-fb-dialog[open]')?.close(),
    wl: () => document.querySelector('dialog.cc-welcome-dialog[open]')?.close(),
    fav: () => {
      if (ccOnlyFav) ccFavBtn.click();
    },
  };
  const was = { detail: false, page: false, dialog: false, shop: false, fav: false, al: false, fb: false, wl: false };
  function sync(type) {
    const now = is[type]();
    if (now === was[type]) return;
    was[type] = now;
    if (now && type === 'page' && window.ccNoPushPage) {
      window.ccNoPushPage = false; // réouverture par « retour » : pas de nouvelle entrée
      return;
    }
    if (!now && type === 'page' && window.ccPageToCat) {
      window.ccPageToCat = false;
      const j = stack.lastIndexOf('page');
      if (j >= 0) stack[j] = 'cat';
      else {
        stack.push('cat');
        history.pushState({ cc: 'cat' }, '');
      }
      return;
    }
    if (now) {
      stack.push(type);
      history.pushState({ cc: type }, '');
    } else {
      if (popping) return;
      const i = stack.lastIndexOf(type);
      if (i < 0) return;
      const n = stack.length - i;
      stack.splice(i);
      if (type === 'detail') trail.length = 0;
      if (n > 0) goBack(n);
    }
  }
  new MutationObserver(() => sync('detail')).observe(md, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => sync('page')).observe(home, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => sync('dialog')).observe(ccDialog, { attributes: true, attributeFilter: ['open'] });
  ccDialog.addEventListener('close', () => sync('dialog'));
  new MutationObserver(() => sync('fav')).observe(ccFavBtn, { attributes: true, attributeFilter: ['aria-pressed'] });
  new MutationObserver(() => sync('fav')).observe(home, { attributes: true, attributeFilter: ['class'] });
  // Panneau « Allergènes » (bouton de la barre du bas) : même historique que les autres boîtes
  const alDlg = document.getElementById('ccAlFilter');
  if (alDlg) {
    new MutationObserver(() => sync('al')).observe(alDlg, { attributes: true, attributeFilter: ['open'] });
    alDlg.addEventListener('close', () => sync('al'));
  }
  // Message d'accueil (créé par welcome.js)
  window.ccWatchWelcome = (d) => {
    new MutationObserver(() => sync('wl')).observe(d, { attributes: true, attributeFilter: ['open'] });
    d.addEventListener('close', () => sync('wl'));
  };
  // Boîte « Votre avis » (créée à la demande par feedback.js)
  window.ccWatchFeedback = (d) => {
    new MutationObserver(() => sync('fb')).observe(d, { attributes: true, attributeFilter: ['open'] });
    d.addEventListener('close', () => sync('fb'));
  };
  // Boîte « Boutique » : créée plus loin, on la branche sur le même historique
  window.ccWatchShopDialog = (dlg) => {
    new MutationObserver(() => sync('shop')).observe(dlg, { attributes: true, attributeFilter: ['open'] });
    dlg.addEventListener('close', () => sync('shop'));
  };
  // Bouton « retour » de la fiche : agit tout de suite, l'historique est resynchronisé ensuite
  window.ccBack = () => {
    if (!is.detail()) return;
    if (stack[stack.length - 1] === 'nav') {
      stack.pop();
      const id = trail.pop();
      const prev = ccAll.find(p => p.id === id);
      if (prev) baseShow(prev, true);
      goBack(1);
    } else closeDetail();
  };
  addEventListener('popstate', () => {
    if (skip > 0) {
      skip--;
      if (!skip) clearTimeout(skipTimer);
      return;
    }
    const type = stack.pop();
    if (!type) {
      // Une page ou une fiche restée ouverte sans entrée d'historique (ex. « Catégories » rouverte) : on la ferme.
      // Sinon rien à faire : sur l'accueil, « Retour » quitte simplement la page, comme sur n'importe quel site.
      if (is.detail()) shut.detail();
      else if (is.page()) shut.page();
      return;
    }
    if (type === 'nav') {
      const id = trail.pop();
      const prev = ccAll.find(p => p.id === id);
      if (prev) baseShow(prev, true);
      return;
    }
    if (type === 'sub') {
      window.ccReopenInfo();
      return;
    }
    if (type === 'cat') {
      // retour depuis la liste d'une catégorie choisie : on revient à la page « Catégories » (sans nouvelle entrée)
      if (!is.page()) window.ccNoPushPage = true;
      window.ccOpenCategories();
      return;
    }
    popping = true;
    try {
      shut[type]();
    } finally {
      was[type] = is[type]();
      popping = false;
    }
  });
})();
