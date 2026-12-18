// Club Café — lecture des feuilles Google Sheets (CSV → produits / catégories).
// UNIQUE source de la logique : utilisée par le site (js/sheet.js) ET par scripts/sync-sheet.mjs. Ne pas la recopier ailleurs.
// Aucune dépendance au navigateur ni à Node : readProducts(csv, { photo, productFallbacks, onSkipped }) reçoit ce qu'il lui faut.
(function (root) {
  'use strict';

  // ---------- CSV ----------
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
        else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c !== '\r') field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(v => String(v).trim() !== ''));
  }

  function toObjects(rows) {
    if (!rows.length) return [];
    const head = rows[0].map(h => String(h).trim().toLowerCase());
    return rows.slice(1).map(r => {
      const o = {};
      head.forEach((h, i) => { if (h) o[h] = r[i] === undefined ? '' : r[i]; });
      return o;
    });
  }

  // ---------- nettoyage ----------
  const text = v => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  const dateIso = v => {
    const s = text(v);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s); // jour/mois/année (format français de la feuille)
    return m ? m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0') : s;
  };
  const isTrue = v => /^(oui|yes|true|vrai|1|x)$/i.test(text(v));
  // identifiant : accents retirés (crêpes → crepes), minuscules, espaces → tirets ; le même traitement s'applique aux deux feuilles
  const slug = v => {
    const s = text(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    return /^[a-z0-9_-]{1,40}$/.test(s) ? s : '';
  };
  // Les liens d'images de ce dépôt écrits sous la forme github.com/…/blob/main/images/X?raw=true (ou raw.githubusercontent.com)
  // sont convertis en chemin relatif images/X : même origine que le site, donc plus rapide, sans limite de débit GitHub
  // et sans ancienne copie gardée par le CDN de raw.githubusercontent.com.
  const GH_IMG = /^https:\/\/(?:github\.com\/clubcafe-menu\/club-cafe-menu-digital\/(?:blob|raw)\/[^/]+|raw\.githubusercontent\.com\/clubcafe-menu\/club-cafe-menu-digital\/[^/]+)\/(images\/[^?#]+)(?:[?#].*)?$/i;
  function cleanUrl(v) {
    const u = text(v);
    if (!u || /["'<>`\\\s]/.test(u)) return '';
    const gh = GH_IMG.exec(u); if (gh) return gh[1];
    return /^(https?:\/\/|images\/|\.\/images\/|data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,])/i.test(u) ? u : '';
  }

  // Corrections ciblées sur les anciens libellés, sans toucher aux prix ni aux déclarations.
  function wording(value) {
    return text(value)
      .replace(/Boissons Chauds\b/gi, 'Boissons chaudes')
      .replace(/Boissons Frappé$/i, 'Boissons frappées')
      .replace(/Reutlisable/gi, 'réutilisable')
      .replace(/Viennoiserie Classiqe/gi, 'viennoiserie classique')
      .replace(/Du 8h30 Au 11:30/gi, 'De 8 h 30 à 11 h 30')
      .replace(/33cl\b/g, '33 cl')
      .replace(/50cl\b/g, '50 cl');
  }
  function prepareMenu(data) {
    for (const c of data.cats || []) {
      c.name = wording(c.name);
      if (c.id === 'crepes' && /^cr[eê]pes?$/i.test(c.name)) c.name = 'Gaufres & Crêpes';
    }
    const ids = new Set();
    for (const p of [...data.menuItems, ...data.offers, ...data.items]) {
      ids.add(p.id);
      for (const key of ['name', 'sub', 'desc', 'detail']) p[key] = wording(p[key]);
      if (p.name === 'Formule Le Club') {
        if (p.cat === 'matin') p.name += ' – Petit-déjeuner';
        if (p.cat === 'offres') p.name += ' – Pâtisserie';
      }
      if (p.img === 'https://loremflickr.com/640/640/tea,cup?lock=313') p.img = 'images/The-infusion.webp';
      if (p.fallbackImg && /^https?:/.test(p.fallbackImg)) p.fallbackImg = 'images/icon-192.png';
    }
    for (const p of [...data.menuItems, ...data.offers, ...data.items]) {
      if (p.pair) {
        p.pair = [...new Set(p.pair.filter(id => ids.has(id) && id !== p.id))];
        if (!p.pair.length) delete p.pair;
      }
    }
    for (const g of data.shop || []) {
      g.fr = wording(g.fr);
      g.desc = wording(g.desc);
      g.detail = wording(g.detail);
    }
    return data;
  }

  function readCategories(csv) {
    const list = [], seen = new Set();
    for (const r of toObjects(parseCSV(csv))) {
      const id = slug(r.id), name = text(r.name);
      if (!id || !name || seen.has(id)) continue;
      seen.add(id);
      list.push({ id, name: wording(name), icon: text(r.icon) });
    }
    return list;
  }

  function readProducts(csv, env) {
    env = env || {};
    const photo = env.photo || {}, productFallbacks = env.productFallbacks || {};
    const rows = parseCSV(csv);
    if (!rows.length) throw new Error('feuille produits vide');
    const head = rows[0].map(h => String(h).trim().toLowerCase());
    if (!head.includes('id') || !head.includes('name') || !head.includes('cat')) throw new Error('colonnes id / cat / name introuvables');
    const out = { menuItems: [], offers: [], items: [], shop: [] }, seen = new Set();
    let skipped = 0;
    for (const r of toObjects(rows)) {
      const id = /^\d{1,9}$/.test(text(r.id)) ? parseInt(text(r.id), 10) : 0;
      const cat = slug(r.cat), name = text(r.name);
      if (!id || !cat || !name || seen.has(id)) { skipped++; continue; }
      seen.add(id);
      const desc = text(r.desc);
      // cat = boutique : produit de « La Boutique » (ni catégorie, ni recherche) ; colonnes name, desc, price, img
      if (cat === 'boutique') { out.shop.push({ fr: name, desc, detail: text(r.detail), price: text(r.price), img: cleanUrl(r.img) }); continue; }
      const p = {
        id, cat, name,
        price: text(r.price) || 'Prix en café',
        desc,
        detail: text(r.detail) || desc,
        img: cleanUrl(r.img),
        extra: text(r.extra)
      };
      p.sub = text(r.sub);   // colonne « sub » : sous-catégorie (nom du bouton), ex. Muffins
      p.allergens = text(r.allergens);
      p.traces = text(r.traces);
      p.allergens_verified = isTrue(r.allergens_verified);
      p.allergens_updated = dateIso(r.allergens_updated);
      p.price_m = text(r.price_m);   // colonnes « price_m » / « price_l » : prix des tailles Moyen / Grand (facultatif)
      p.price_l = text(r.price_l);
      // colonne « pair » : ids des produits suggérés, ex. 300,305,412
      const pair = text(r.pair).split(/[\s,;|]+/).map(n => parseInt(n, 10)).filter(n => n > 0 && n !== id);
      if (pair.length) p.pair = pair.slice(0, 6);
      if (isTrue(r.soldout)) p.soldout = true;   // colonne « soldout » = oui → produit épuisé (affiché estompé avec la pastille « Épuisé »)
      // colonne « featured » : oui/1/x = affiché dans « À découvrir » ; un nombre (1, 2, 3…) = position dans la bande (le plus petit d'abord)
      { const f = text(r.featured); if (/^[1-9]\d*$/.test(f)) { p.featured = true; p.featuredOrder = Number(f); } else if (isTrue(f)) p.featured = true; }
      if (cat === 'offres') {
        p.badge = text(r.badge) || 'OFFRE';
        p.second = cleanUrl(r.second) || p.img;
        if (isTrue(r.official)) p.official = true;
        out.offers.push(p);
      } else if (cat === 'menus') {
        out.menuItems.push(p);
      } else {
        p.fallbackImg = productFallbacks[cat] || photo.capp;
        if (!p.img) p.img = p.fallbackImg;
        else if (/^data:/i.test(p.img)) p.fallbackImg = p.img;   // dessin intégré : il sert aussi de secours
        out.items.push(p);
      }
    }
    if (skipped && typeof env.onSkipped === 'function') env.onSkipped(skipped);
    if (out.menuItems.length + out.offers.length + out.items.length === 0) throw new Error('aucun produit valide');
    return prepareMenu(out);
  }

  root.CCSheetCore = { parseCSV, toObjects, readCategories, readProducts, prepareMenu };
})(typeof globalThis !== 'undefined' ? globalThis : this);
