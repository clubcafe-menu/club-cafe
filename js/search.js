let searchFrame = 0;
function ccClearQuery() {
  cancelAnimationFrame(searchFrame);
  searchFrame = 0;
  search.value = '';
  search.blur();
  search.closest('.search').classList.remove('has-query');
  const suggestions = document.getElementById('ccSearchSuggestions');
  if (suggestions) {
    suggestions.hidden = true;
    suggestions.replaceChildren();
  }
}
function ccExitFavorites() {
  if (!ccOnlyFav) return;
  ccOnlyFav = false;
  ccFavBtn.setAttribute('aria-pressed', 'false');
}
search.addEventListener('input', () => {
  ccExitFavorites();
  if (searchFrame) cancelAnimationFrame(searchFrame);
  searchFrame = requestAnimationFrame(() => {
    searchFrame = 0;
    renderProducts();
  });
});

/* Search enhancement: existing live filtering remains the source of truth. */
(() => {
  const field = document.getElementById('search');
  const wrapper = field.closest('.search');
  const clear = document.getElementById('clearSearch');
  const searchButton = wrapper.querySelector('button[aria-label="Rechercher"]');
  const sync = () => wrapper.classList.toggle('has-query', field.value.length > 0);
  field.addEventListener('input', sync);
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && field.value) {
      field.value = '';
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  clear.addEventListener('click', () => {
    field.value = '';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
  });
  searchButton.addEventListener('click', () => {
    if (!field.value.trim()) field.focus();
    else ccSubmitSearch();
  });
  // Also sync when the Home action clears the search programmatically.
  document.getElementById('homeBtn').addEventListener('click', () => requestAnimationFrame(sync));
  sync();
})();

let ccFilter = 'all';
const ccSelect = document.createElement('select');
ccSelect.setAttribute('aria-label', 'Filtrer les produits');
const ccFilters = [
  ['all', 'Tous'],
  ['hot', 'Chaud'],
  ['cold', 'Froid'],
  ['softs', 'Softs'],
  ['sweet', 'Sucré'],
  ['savory', 'Salé'],
];
ccSelect.innerHTML = ccFilters.map(([v, f]) => `<option value="${v}">${f}</option>`).join('');
ccTools.append(ccSelect);
ccSelect.onchange = () => {
  ccExitFavorites();
  ccFilter = ccSelect.value;
  renderProducts();
  requestAnimationFrame(ccScrollToList);
};
// catégories de chaque choix du filtre (ids de la feuille « categories »)
const ccFilterCats = {
  hot: ['chaus', 'cafes'], // Boissons chaudes
  cold: ['gourmands'], // Boissons fraîches
  softs: ['froids'], // Softs : boissons gazeuses, jus, eaux
  sweet: ['desserts', 'crepes'],
  savory: ['sales'],
};
const ccFilterHas = (v, p) => v === 'all' || (ccFilterCats[v] || []).includes(p.cat);
window.ccFilterMatch = (p) => ccFilterHas(ccFilter, p);

function ccSubmitSearch() {
  search.blur();
  renderProducts();
  document.getElementById('ccSearchSuggestions').hidden = true;
  requestAnimationFrame(ccScrollToList);
}
(() => {
  const box = document.createElement('div');
  box.id = 'ccSearchSuggestions';
  box.className = 'cc-search-suggestions';
  box.hidden = true;
  search.closest('.search').after(box);
  search.setAttribute('enterkeyhint', 'search');
  search.setAttribute('autocomplete', 'off');
  function suggest() {
    const q = ccNormalize(search.value);
    box.replaceChildren();
    if (!q || document.activeElement !== search) {
      box.hidden = true;
      return;
    }
    const matches = ccAll.filter((p) => ccFilterHas(ccFilter, p) && q.split(/\s+/).every((w) => ccNormalize(p.name).includes(w))).slice(0, 5);
    for (const p of matches) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.name;
      b.addEventListener('pointerdown', (e) => e.preventDefault());
      b.onclick = () => {
        search.value = p.name;
        search.dispatchEvent(new Event('input', { bubbles: true }));
        ccSubmitSearch();
      };
      box.append(b);
    }
    box.hidden = !matches.length;
  }
  search.addEventListener('input', suggest);
  search.addEventListener('focus', suggest);
  search.addEventListener('blur', () =>
    setTimeout(() => {
      if (!box.contains(document.activeElement)) box.hidden = true;
    }, 150),
  );
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      ccSubmitSearch();
    }
    if (e.key === 'Escape') box.hidden = true;
  });
  document.getElementById('homeBtn').addEventListener('click', () => (box.hidden = true));
  const sticky = document.createElement('div');
  sticky.className = 'cc-sticky-controls';
  chips.before(sticky);
  // ordre fixe : catégories → sous-catégories → filtre ; seules les deux premières restent collées en descendant
  sticky.append(chips);
  const subBar = document.getElementById('ccSubcats');
  if (subBar) {
    const subWrap = document.createElement('div');
    subWrap.className = 'cc-sub-wrap';
    subWrap.hidden = subBar.hidden;
    subWrap.append(subBar);
    sticky.append(subWrap);
    new MutationObserver(() => (subWrap.hidden = subBar.hidden)).observe(subBar, { attributes: true, attributeFilter: ['hidden'] });
  }
  sticky.append(ccTools);
  const count = document.createElement('span');
  count.className = 'cc-filter-count';
  count.setAttribute('aria-live', 'polite');
  ccTools.append(count);
  function counts() {
    const n = products.querySelectorAll('.product').length;
    const label = n + ' ' + (n === 1 ? 'produit' : 'produits');
    if (count.textContent !== label) count.textContent = label;
    for (const o of ccSelect.options) {
      const f = ccFilters.find((x) => x[0] === o.value);
      const k = ccAll.filter((p) => {
        const q = ccNormalize(search.value);
        return (
          (!q || q.split(/\s+/).every((w) => ccNormalize(p.name + ' ' + p.desc).includes(w))) &&
          ccFilterHas(o.value, p)
        );
      }).length;
      const t = f[1] + ' (' + k + ')';
      if (o.textContent !== t) o.textContent = t;
    }
  }
  new MutationObserver(counts).observe(products, { childList: true });
  counts();
  window.addEventListener(
    'scroll',
    () => document.querySelector('.brand-header').classList.toggle('cc-compact', window.scrollY > 70),
    { passive: true },
  );
})();
