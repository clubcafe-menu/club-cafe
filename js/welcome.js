
 // Club Café — message d'accueil
(() => {
  'use strict';

  const STORAGE_KEY = 'ccWelcomeLastSeen';
  const DURATION = 24 * 60 * 60 * 1000;

  let lastSeen = 0;
  let dialog = null;
  let awaitingClose = false;

  function rememberSeen() {
    lastSeen = Date.now();

    try {
      localStorage.setItem(STORAGE_KEY, String(lastSeen));
    } catch (e) {
      /* ignore */
    }
  }

  function createWelcome() {
    const dialog = document.createElement('dialog');

    dialog.id = 'ccWelcomeDialog';
    dialog.className = 'cc-welcome-dialog';
    dialog.setAttribute('aria-labelledby', 'ccWelcomeTitle');

    dialog.innerHTML = `
      <button id="ccWelcomeClose"
        class="cc-welcome-close"
        type="button"
        aria-label="Fermer">×</button>

      <img class="cc-welcome-logo"
        src="images/logo.png"
        alt="Club Café"
        width="885"
        height="328">

      <h2 id="ccWelcomeTitle">Bienvenue chez Club Café</h2>
      <p class="cc-welcome-intro">Découvrez nos boissons et nos gourmandises. Bonne dégustation !</p>
      <p class="cc-welcome-note">En période de forte affluence, le temps à table est limité à <strong>30 minutes</strong> pour que chacun puisse en profiter. Merci de libérer votre table après votre consommation.</p>
      <button id="ccWelcomeConfirm"
        class="cc-welcome-confirm"
        type="button">
        Découvrir la carte
        <span aria-hidden="true">›</span>
      </button>`;

    document.body.append(dialog);

    if (window.ccWatchWelcome) {
      window.ccWatchWelcome(dialog);
    }

    const unlock = () => {
      document.documentElement.classList.remove(
        'cc-welcome-locked'
      );
    };

    function closeWelcome() {
      rememberSeen();

      if (dialog.open) {
        dialog.close();
      }
    }

    dialog.querySelector('#ccWelcomeClose')
      .addEventListener('click', closeWelcome);

    dialog.querySelector('#ccWelcomeConfirm')
      .addEventListener('click', closeWelcome);

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeWelcome();
    });

    dialog.addEventListener('close', () => {
      rememberSeen();
      unlock();
      awaitingClose = false;
    });

    dialog.tabIndex = -1;

    return dialog;
  }

  function checkWelcome() {
    if (
      document.visibilityState === 'hidden' ||
      awaitingClose ||
      (dialog && dialog.open)
    ) {
      return;
    }

    try {
      lastSeen = Math.max(
        lastSeen,
        Number(localStorage.getItem(STORAGE_KEY)) || 0
      );
    } catch (e) {
      /* stockage indisponible */
    }

    if (Date.now() - lastSeen < DURATION) {
      return;
    }

    if (!dialog) {
      dialog = createWelcome();
    }

    dialog.showModal();
    awaitingClose = true;

    dialog.focus({ preventScroll: true });

    document.documentElement.classList.add(
      'cc-welcome-locked'
    );
  }

  document.addEventListener(
    'visibilitychange',
    checkWelcome
  );

  window.addEventListener(
    'pageshow',
    checkWelcome
  );

  window.addEventListener(
    'focus',
    checkWelcome
  );

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      checkWelcome,
      { once: true }
    );
  } else {
    checkWelcome();
  }
})();
