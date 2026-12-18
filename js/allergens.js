/* Données déclaratives uniquement : aucune déduction à partir des recettes. */
const ccAllergens = [['gluten','Céréales contenant du gluten','🌾'],['crustaces','Crustacés','🦐'],['oeufs','Œufs','🥚'],['poissons','Poissons','🐟'],['arachides','Arachides','🥜'],['soja','Soja','🫘'],['lait','Lait','🥛'],['fruits-a-coque','Fruits à coque','🌰'],['celeri','Céleri','🌿'],['moutarde','Moutarde','🟡'],['sesame','Sésame','🥯'],['sulfites','Anhydride sulfureux et sulfites','🍷'],['lupin','Lupin','🌱'],['mollusques','Mollusques','🐚']];
const CC_AL_MAX_AGE_DAYS = 180; // au-delà, la fiche repasse « À vérifier » (mettre 0 pour désactiver)
function ccAllergenDateState(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
  if (!m) return 'invalid';
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return 'invalid';
  const days = (Date.now() - t) / 864e5;
  if (days < -1) return 'invalid'; // date future (1 jour de tolérance pour les fuseaux)
  if (CC_AL_MAX_AGE_DAYS > 0 && days > CC_AL_MAX_AGE_DAYS) return 'expired';
  return 'ok';
}
// Tolère les écritures courantes de la feuille (accents, espaces, singulier/pluriel) : « crustacés » → crustaces, « fruits à coque » → fruits-a-coque, « œuf » → oeufs…
// Un mot qui ne correspond à aucun allergène reste inconnu et la fiche reste « À vérifier ».
const CC_AL_ALIAS = {
  gluten: 'gluten', cereale: 'gluten', cereales: 'gluten',
  crustace: 'crustaces', crustaces: 'crustaces',
  oeuf: 'oeufs', oeufs: 'oeufs', 'oeuf-s': 'oeufs',
  poisson: 'poissons', poissons: 'poissons',
  arachide: 'arachides', arachides: 'arachides', cacahuete: 'arachides', cacahuetes: 'arachides',
  soja: 'soja', lait: 'lait',
  'fruit-a-coque': 'fruits-a-coque', 'fruits-a-coque': 'fruits-a-coque', 'fruit-a-coques': 'fruits-a-coque', 'fruits-a-coques': 'fruits-a-coque', 'fruits-coque': 'fruits-a-coque',
  celeri: 'celeri', moutarde: 'moutarde',
  sesame: 'sesame', 'graines-de-sesame': 'sesame',
  sulfite: 'sulfites', sulfites: 'sulfites', so2: 'sulfites', 'anhydride-sulfureux': 'sulfites', 'anhydride-sulfureux-et-sulfites': 'sulfites',
  lupin: 'lupin',
  mollusque: 'mollusques', mollusques: 'mollusques',
  aucun: 'aucun', aucune: 'aucun'
};
function ccAlCanon(tok) {
  const k = String(tok).trim().toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_’']+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return Object.prototype.hasOwnProperty.call(CC_AL_ALIAS, k) ? CC_AL_ALIAS[k] : k;
}
function ccAllergenData(p) {
  const parse = v => typeof v === 'string' && v.trim() ? v.trim().split(/\s*[,;|]\s*/).map(ccAlCanon) : [];
  const a = parse(p.allergens), t = parse(p.traces), valid = new Set(ccAllergens.map(x=>x[0]));
  const explicit = v => typeof v === 'string' && v.trim() !== '';
  const known = x => x.every(k=>valid.has(k)) || (x.length===1 && x[0]==='aucun');
  const dateState = ccAllergenDateState(p.allergens_updated);
  const verified = p.allergens_verified === true && explicit(p.allergens) && explicit(p.traces) && known(a) && known(t) && dateState === 'ok';
  // raison de l'échec (affichée seulement avec ?al=debug dans l'adresse, pour aider à corriger la feuille)
  const reason = verified ? '' :
    p.allergens_verified !== true ? 'allergens_verified n’est pas TRUE' :
    !explicit(p.allergens) || !explicit(p.traces) ? 'colonne allergens ou traces vide' :
    !known(a) || !known(t) ? 'identifiant d’allergène inconnu (voir la liste)' :
    dateState === 'expired' ? 'date de vérification trop ancienne' : 'date invalide, future ou mal formatée';
  return {verified, expired: dateState === 'expired', reason, a:a.filter(k=>valid.has(k)), t:t.filter(k=>valid.has(k))};
}
function ccAllergenDetail(p) {
  const d = ccAllergenData(p);
  const labels = (keys, type) => ccAllergens.filter(x => keys.includes(x[0])).map(x => `
    <span class="cc-al-chip cc-al-chip--${type}">${x[2] ? `<span class="cc-al-emoji" aria-hidden="true">${x[2]}</span>` : ''}<span>${x[1]}</span></span>`).join('');
  return `<section class="cc-extra cc-al-detail">
    <div class="cc-al-header"><h3>Allergènes</h3><span class="cc-al-info" aria-hidden="true">ⓘ</span></div>
    ${d.verified ? `
      <div class="cc-al-group"><h4>Contient</h4><div class="cc-al-chips">${labels(d.a, 'contains') || '<span class="cc-al-empty">Aucun déclaré</span>'}</div></div>
      <div class="cc-al-separator"></div>
      <div class="cc-al-group cc-al-traces"><h4>Traces possibles</h4><div class="cc-al-chips">${labels(d.t, 'trace') || '<span class="cc-al-empty">Aucune déclarée</span>'}</div></div>
      <p class="cc-al-date">Fiche vérifiée le ${p.allergens_updated}.</p>
    ` : `<div class="cc-al-unverified"><span aria-hidden="true">⚠️</span><div><strong>Informations à vérifier</strong><p>${d.expired ? 'Dernière vérification trop ancienne.' : 'Fiche non confirmée.'}${/[?&]al=debug/.test(location.search) ? ` <small>[debug : ${d.reason}${p.allergens_updated ? ' · date lue : ' + safe(p.allergens_updated) : ''}]</small>` : ''}</p></div></div>`}
    <div class="cc-al-separator"></div>
    <button type="button" class="cc-al-table-link" data-cc-allergens><span aria-hidden="true">▦</span><span>Voir le tableau des allergènes</span><span class="cc-al-arrow" aria-hidden="true">›</span></button>
    <p class="cc-al-notice">Les recettes, options et contaminations croisées peuvent modifier ces informations. Consultez notre équipe avant de consommer.</p>
  </section>`;
}
function ccMountAllergens(root) {
  const selected = new Set();
  root.innerHTML += `<div class="cc-al-panel"><p class="cc-al-warning">En cas d’allergie, consultez notre équipe avant de consommer. L’absence déclarée ne garantit pas l’absence de contamination croisée. Les options et suppléments doivent être vérifiés séparément.</p><fieldset><legend>Allergènes à éviter</legend><div class="cc-al-options">${ccAllergens.map(x=>`<label><input type="checkbox" value="${x[0]}"> ${x[2]} ${x[1]}</label>`).join('')}</div></fieldset><button type="button" class="cc-al-reset">Réinitialiser</button><label class="cc-al-search">Rechercher un produit<input type="search" placeholder="Nom du produit"></label><p class="cc-al-count" role="status"></p><p class="cc-al-legend">● Contient · ▲ Traces possibles · — Non déclaré · ? À vérifier</p><div class="cc-al-scroll" tabindex="0" role="region" aria-label="Tableau des allergènes"><table><caption>Tableau des allergènes par produit</caption><thead><tr><th scope="col">Produit</th>${ccAllergens.map(x=>`<th scope="col">${x[1]}</th>`).join('')}</tr></thead><tbody></tbody></table></div></div>`;
  const panel=root.querySelector('.cc-al-panel'), input=panel.querySelector('input[type=search]');
  function draw(){
    const all=[...menuItems,...offers,...items];
    const list=all.filter(p=>{const d=ccAllergenData(p);return ccNormalize(p.name).includes(ccNormalize(input.value)) && (!selected.size || (d.verified && [...selected].every(k=>!d.a.includes(k)&&!d.t.includes(k))));});
    panel.querySelector('.cc-al-count').textContent=`${list.length} produit(s) sur ${all.length}. `+(selected.size?'Les fiches non vérifiées et les allergènes sélectionnés (y compris les traces) sont exclus. Aucun résultat ne garantit une consommation sans risque.':'');
    panel.querySelector('tbody').innerHTML=list.map(p=>{const d=ccAllergenData(p);return `<tr><th scope="row">${safe(p.name)}</th>${ccAllergens.map(([k])=>{const s=!d.verified?'unknown':d.a.includes(k)?'contains':d.t.includes(k)?'trace':'absent';const v={unknown:['?','À vérifier'],contains:['●','Contient'],trace:['▲','Traces possibles'],absent:['—','Non déclaré']}[s];return `<td class="cc-al-${s}" title="${v[1]}"><span aria-hidden="true">${v[0]}</span><span class="cc-al-sr">${v[1]}</span></td>`;}).join('')}</tr>`;}).join('');
  }
  panel.addEventListener('change',e=>{if(e.target.type==='checkbox'){e.target.checked?selected.add(e.target.value):selected.delete(e.target.value);draw();}});
  input.addEventListener('input',draw);
  panel.querySelector('.cc-al-reset').onclick=()=>{selected.clear();panel.querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=false);input.value='';draw();};
  window.ccRefreshAllergens=()=>{if(panel.isConnected)draw();};draw();
}

/* ===== Filtre « allergènes à éviter » (accueil) =====
   Choix de l'utilisateur : on masque les produits qui CONTIENNENT l'allergène, qui en ont des TRACES,
   et ceux dont la fiche n'est pas vérifiée (on ne peut pas affirmer qu'ils sont sûrs). */
const ccAlSel = new Set();
function ccAlIsActive() { return ccAlSel.size > 0; }
function ccAlPass(p) {
  if (!ccAlSel.size) return true;
  const d = ccAllergenData(p);
  return d.verified && [...ccAlSel].every(k => !d.a.includes(k) && !d.t.includes(k));
}
function ccAlLabel(k) { const x = ccAllergens.find(a => a[0] === k); return x ? x[1] : k; }
function ccAlNames() { return [...ccAlSel].map(ccAlLabel); }
function ccAlEmoji(k) { const x = ccAllergens.find(a => a[0] === k); return x ? x[2] : ''; }
function ccAlSetNote(hidden, unknown) {
  let note = document.getElementById('ccAlNote');
  if (!ccAlSel.size) { if (note) note.remove(); return; }
  if (!note) {
    note = document.createElement('div');
    note.id = 'ccAlNote';
    note.className = 'cc-alf-live';
    note.setAttribute('role', 'status');
    document.getElementById('products').before(note);
    note.addEventListener('click', e => {
      const tag = e.target.closest('.cc-alf-tag');
      const reset = e.target.closest('.cc-alf-note-reset');
      if (!tag && !reset) return;
      if (tag) ccAlSel.delete(tag.dataset.al); else ccAlSel.clear();
      if (window.ccAlChanged) window.ccAlChanged();
      // la note est reconstruite : on remet le focus clavier sur un bouton encore présent
      const n = document.getElementById('ccAlNote');
      const next = n && n.querySelector('.cc-alf-tag, .cc-alf-note-reset');
      if (next) next.focus();
    });
  }
  note.innerHTML = `<p class="cc-alf-live-title">Filtre allergènes actif · sans :</p>` +
    `<div class="cc-alf-tags">${[...ccAlSel].map(k => `<button type="button" class="cc-alf-tag" data-al="${k}" aria-label="Retirer ${ccAlLabel(k)} du filtre">${ccAlEmoji(k) ? `<span aria-hidden="true">${ccAlEmoji(k)}</span>` : ''}<span>${ccAlLabel(k)}</span><span class="cc-alf-tag-x" aria-hidden="true">✕</span></button>`).join('')}</div>` +
    `<button type="button" class="cc-alf-note-reset"><span aria-hidden="true">✕</span><span>Retirer le filtre</span></button>`;
}
// Produits dont la fiche allergènes n'est pas vérifiée : jamais mélangés aux produits confirmés, dans une liste repliée.
function ccAlSetUnknown(list) {
  let box = document.getElementById('ccAlUnknown');
  if (!ccAlSel.size || !list.length) { if (box) box.remove(); return; }
  if (!box) {
    box = document.createElement('details');
    box.id = 'ccAlUnknown';
    box.className = 'cc-alf-unknown';
    document.getElementById('products').after(box);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-id]');
      if (!b) return;
      const p = [...menuItems, ...items, ...offers].find(x => x.id === Number(b.dataset.id));
      if (p) showItem(p, true);
    });
  }
  box.innerHTML = `<summary>Fiche à vérifier (${list.length})</summary>` +
    `<div class="cc-alf-unk-list">${list.map(p => `<button type="button" class="cc-alf-unk-item" data-id="${p.id}">` +
      (p.img ? `<img src="${safe(p.img)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="cc-alf-unk-noimg"></span>') +
      `<span class="cc-alf-unk-txt"><strong>${safe(p.name)}</strong>${p.price ? `<small>${safe(p.price)}</small>` : ''}</span>` +
      `<span class="cc-alf-badge">À vérifier</span></button>`).join('')}</div>`;
}
function ccAlMountFilter(opts) {
  const entry = document.getElementById('ccNavAl');
  if (!entry || document.getElementById('ccAlFilter')) return;
  const badge = entry.querySelector('.cc-nav-badge');
  const panel = document.createElement('dialog');
  panel.id = 'ccAlFilter';
  panel.className = 'cc-alf cc-alf-dialog';
  panel.setAttribute('aria-label', 'Filtre par allergènes');
  panel.innerHTML = `<div class="cc-alf-head"><h2>Allergènes</h2><button type="button" class="cc-alf-close" aria-label="Fermer">×</button></div><p class="cc-alf-hint">Touchez les allergènes à éviter : les produits concernés disparaissent de la carte.</p>
    <div class="cc-alf-grid">${ccAllergens.map(([k, l, e]) => `<button type="button" class="cc-alf-chip" data-al="${k}" aria-pressed="false"><span class="cc-alf-emoji" aria-hidden="true">${e}</span><span class="cc-alf-name">${l}</span><span class="cc-alf-mark" aria-hidden="true">✕</span></button>`).join('')}</div>
    <p class="cc-alf-summary" role="status" aria-live="polite"></p>
    <div class="cc-alf-actions"><button type="button" class="cc-alf-go">Voir les produits</button><button type="button" class="cc-alf-reset">Réinitialiser</button><button type="button" class="cc-alf-table">Tableau complet →</button></div>
    <p class="cc-alf-legal">En cas d’allergie, consultez notre équipe avant de consommer. Les produits dont la fiche n’est pas vérifiée sont masqués. L’absence déclarée ne garantit pas l’absence de contamination croisée ; les options et suppléments doivent être vérifiés séparément.</p>`;
  document.body.append(panel);
  function sync() {
    const n = ccAlSel.size, open = panel.open;
    entry.classList.toggle('is-active', n > 0);
    entry.setAttribute('aria-expanded', String(open));
    entry.setAttribute('aria-label', n ? 'Allergènes, ' + n + (n > 1 ? ' exclus' : ' exclu') : 'Allergènes');
    if (badge) { badge.hidden = !n; badge.textContent = n ? String(n) : ''; }
    panel.querySelectorAll('.cc-alf-chip').forEach(b => b.setAttribute('aria-pressed', String(ccAlSel.has(b.dataset.al))));
    const all = [...menuItems, ...items, ...offers], ok = n ? all.filter(ccAlPass).length : all.length;
    panel.querySelector('.cc-alf-summary').textContent = n ? `${ok} produit${ok > 1 ? 's' : ''} confirmé${ok > 1 ? 's' : ''} sans ${ccAlNames().join(', ')}, sur ${all.length}.` : '';
    panel.querySelector('.cc-alf-go').textContent = n ? `Voir les produits (${ok})` : 'Voir les produits';
    panel.querySelector('.cc-alf-reset').disabled = !n;
  }
  window.ccAlSync = sync;
  window.ccAlChanged = () => { sync(); if (opts && opts.onChange) opts.onChange(); };
  entry.addEventListener('click', () => { if (panel.open) panel.close(); else panel.showModal(); sync(); });
  panel.addEventListener('close', sync);
  panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
  panel.addEventListener('click', e => {
    const chip = e.target.closest('.cc-alf-chip');
    if (chip) { const k = chip.dataset.al; if (ccAlSel.has(k)) ccAlSel.delete(k); else ccAlSel.add(k); window.ccAlChanged(); return; }
    if (e.target.closest('.cc-alf-reset')) { ccAlSel.clear(); window.ccAlChanged(); return; }
    if (e.target.closest('.cc-alf-close')) { panel.close(); return; }
    if (e.target.closest('.cc-alf-go')) { panel.close(); sync(); if (opts && opts.toList) setTimeout(opts.toList, 60); return; }
    if (e.target.closest('.cc-alf-table')) { panel.close(); if (opts && opts.openTable) setTimeout(opts.openTable, 320); }
  });
  sync();
}
