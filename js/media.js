// Les fichiers ajoutés ultérieurement sans miniature restent visibles en taille normale.
const ccThumb = path => window.CC_THUMBS?.[path] || path || photo.capp;
document.addEventListener('error', event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement) || img.dataset.ccFailed || img.hasAttribute('onerror')) return;
  const src = img.getAttribute('src');
  const index = window.CC_THUMBS || {};
  const alternative = index[src] || Object.keys(index).find(key => index[key] === src);
  img.dataset.ccFailed = '1';
  if (alternative) {
    img.onerror = () => { img.onerror = null; img.src = photo.capp; };
    img.src = alternative;
  } else if (src !== photo.capp) img.src = photo.capp;
}, true);
if (location.protocol !== 'file:' && 'serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('./sw.js');
      const registration = await navigator.serviceWorker.ready;
      // Le premier affichage précède la prise de contrôle du service worker.
      const warm = () => {
        const paths = [...document.images].map(img => img.getAttribute('src'))
          .filter(path => /^images\/thumbs\/[a-f0-9]{16}\.webp$/.test(path));
        registration.active?.postMessage({type:'home', paths:[...new Set(paths)]});
      };
      warm();
      navigator.serviceWorker.addEventListener('controllerchange', warm);
    } catch (e) { console.warn('Mode hors connexion indisponible', e); }
  });
}
