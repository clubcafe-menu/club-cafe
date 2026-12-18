// Club Café — menu lu depuis Google Sheets.
// Les produits et les catégories viennent de deux feuilles Google publiées au format CSV.
// Si la lecture échoue (hors ligne, lien cassé, feuille vide), le site garde les données de data.js
// ou la dernière version de la feuille mémorisée sur l'appareil. Pour désactiver : ajouter ?nosheet à l'adresse.
(() => {
  'use strict';

  const SHEETS = window.CC_SHEETS || {
    produits: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTfNz9WTLf1ZzA63Yawyij2rVQssk4kboHjfGgAUKJjYPiQHckvznIgc0kan5tg8nhs166jgb2iIhqi/pub?output=csv',
    categories: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTbgJZJBa-CoaEU5b8Z5JGu7EVHcn5e_3koc_3T7ZjLu1CZLF7gc2suVD1zA6E7csnR3RkY9usbVRgj/pub?output=csv'
  };
  const CACHE_KEY = 'ccSheetCache.v4';
  const CACHE_LIFETIME = 24 * 60 * 60 * 1000;
  const TIMEOUT_MS = 8000;

  const localOnly = /[?&]nosheet\b/.test(location.search);
  if (typeof cats === 'undefined' || typeof items === 'undefined' || typeof menuItems === 'undefined' || typeof offers === 'undefined') return;

  window.ccSheetStatus = { source: 'data.js', error: null };

  const Core = window.CCSheetCore;
  if (!Core) return; // sheet-core.js non chargé : on garde data.js
  const { readCategories } = Core;
  const readProducts = (csv) => Core.readProducts(csv, {
    photo: typeof photo !== 'undefined' ? photo : {},
    productFallbacks: typeof productFallbacks !== 'undefined' ? productFallbacks : {},
    onSkipped: (n) => console.warn('[sheet] lignes ignorées (id manquant, doublon ou nom vide) :', n)
  });

  // ---------- application des données ----------
  const replace = (arr, next) => { arr.length = 0; Array.prototype.push.apply(arr, next); };
  const snapshot = () => JSON.stringify({ cats, menuItems, offers, items, shop: window.ccShopData || [] });
  const valid = d => d && ['cats','menuItems','offers','items'].every(key => Array.isArray(d[key])) &&
    d.cats.length > 0 && d.menuItems.length + d.offers.length + d.items.length > 0;
  const notice = document.getElementById('ccSourceNotice');
  function report(message = '') {
    if (!notice) return;
    notice.textContent = message;
    notice.hidden = !message;
  }
  function warn() {
    report('Carte enregistrée · Tarifs à confirmer en café.');
  }

  function apply(d) {
    Core.prepareMenu(d);
    replace(cats, d.cats);
    replace(menuItems, d.menuItems);
    replace(offers, d.offers);
    replace(items, d.items);
    if (Array.isArray(d.shop)) {   // produits de La Boutique (lignes cat = boutique)
      window.ccShopData = d.shop.length ? d.shop : null;
      if (typeof window.ccSetShopGoods === 'function') window.ccSetShopGoods(d.shop);
    }
    // une catégorie utilisée par un produit mais absente de la feuille « categories » est ajoutée
    const known = new Set(cats.map(c => c.id));
    [...menuItems, ...offers, ...items].forEach(p => {
      if (!known.has(p.cat)) { known.add(p.cat); cats.push({ id: p.cat, name: p.cat, icon: '' }); console.warn('[sheet] catégorie absente de la feuille categories :', p.cat); }
    });
  }

  function readCache() {
    try {
      const d = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (valid(d) && Number.isFinite(d.time) && d.time <= Date.now() &&
        Date.now() - d.time < CACHE_LIFETIME && d.time >= (window.CC_SNAPSHOT_TIME || 0)) return d;
      if (d) localStorage.removeItem(CACHE_KEY);
    } catch (e) { /* ignore */ }
    return null;
  }
  function writeCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ cats, menuItems, offers, items, shop: window.ccShopData || [], time: Date.now() })); } catch (e) { /* ignore */ }
  }

  function whenReady(fn) {
    if (document.readyState === 'complete') fn();
    else window.addEventListener('load', fn, { once: true });
  }

  function refreshUI() {
    try {
      const all = () => [...items, ...menuItems, ...offers];
      // app.js garde une liste unique de tous les produits (favoris, suggestions, recherche, compteurs) : on la remet à jour
      if (typeof ccAll !== 'undefined') { ccAll.length = 0; Array.prototype.push.apply(ccAll, [...menuItems, ...items, ...offers]); }
      const id = typeof current !== 'undefined' && current ? current.id : null;
      const md = document.getElementById('mobileDetail');
      const detailOpen = !!(md && md.classList.contains('open'));
      const stillThere = id !== null && all().find(p => p.id === id);
      current = stillThere || items[0] || menuItems[0] || offers[0];
      if (!cats.some(c => c.id === selected)) selected = cats[0]?.id || selected;
      renderChips();
      renderProducts();
      if (typeof window.ccRenderFeatured === 'function') window.ccRenderFeatured();
      if (detailOpen && !stillThere) {
        // le produit affiché a disparu de la feuille : on ferme la fiche plutôt que d'en montrer un autre sans prévenir
        if (typeof closeDetail === 'function') closeDetail();
        if (current) showItem(current);
      } else if (current) {
        // fiche ouverte : on la redessine avec les nouvelles données (prix, épuisé, allergènes) sans la faire remonter
        const top = detailOpen ? md.scrollTop : 0;
        showItem(current, detailOpen);
        if (detailOpen) md.scrollTop = top;
      }
      if (window.ccRefreshAllergens) window.ccRefreshAllergens();
    } catch (e) { console.error('[sheet] rafraîchissement impossible', e); }
  }

  async function fetchText(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } finally { clearTimeout(timer); }
  }

  // L’instantané est daté par la synchronisation, la mémoire locale par la dernière lecture confirmée.
  const cached = localOnly ? null : readCache();
  const snap = window.CC_SNAPSHOT;
  if (cached || valid(snap)) {
    apply(cached || snap);
    window.ccSheetStatus.source = cached ? 'cache' : 'snapshot';
  }
  if (!cats.some(c => c.id === 'menus') && cats.length) window.ccFirstCategory = cats[0].id;
  let applied = snapshot();
  if (localOnly) { warn(); return; }
  if (!cached && (!valid(snap) || Date.now() - (window.CC_SNAPSHOT_TIME || 0) >= CACHE_LIFETIME)) warn();
  let pending = null, lastRead = 0;
  async function refresh() {
    if (pending) return pending;
    if (navigator.onLine === false) { warn(); return; }
    pending = Promise.allSettled([fetchText(SHEETS.produits), fetchText(SHEETS.categories)])
      .then(([prod, cat]) => {
        if (prod.status !== 'fulfilled') throw prod.reason;
        const p = readProducts(prod.value);
        const parsed = cat.status === 'fulfilled' ? readCategories(cat.value) : [];
        const c = parsed.length ? parsed : cats.map(x => ({ ...x }));
        const next = { cats: c, ...p };
        apply(next);
        lastRead = Date.now();
        Object.assign(window.ccSheetStatus, {source:'sheet', error:null, time:lastRead});
        report();
        writeCache();
        const fresh = snapshot();
        if (fresh !== applied) { applied = fresh; whenReady(refreshUI); }
      })
      .catch(e => {
        window.ccSheetStatus.error = String(e.message || e);
        warn();
      })
      .finally(() => { pending = null; });
    return pending;
  }
  // Réessayer automatiquement au retour du réseau et à la reprise de l’application.
  window.addEventListener('online', refresh);
  window.addEventListener('offline', warn);
  function whenVisible() {
    if (!document.hidden && Date.now() - lastRead >= 30 * 60 * 1000) refresh();
  }
  window.addEventListener('pageshow', event => { if (event.persisted) whenVisible(); });
  document.addEventListener('visibilitychange', whenVisible);
  setInterval(whenVisible, 30 * 60 * 1000);
  refresh();
})();
