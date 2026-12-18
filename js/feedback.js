// Club Café — bouton « Votre avis » : réclamation / suggestion + lien d'avis Google.
// Les messages partent vers un script Google (voir apps-script/feedback.gs) : ligne dans un Sheet privé.
(() => {
  'use strict';

  // ===== RÉGLAGES =====
  // URL « …/exec » de l'application web Google Apps Script. Vide = l'envoi est désactivé (le bouton s'affiche quand même).
  const FEEDBACK_URL = 'https://script.google.com/macros/s/AKfycbz-Mh29jdYXtsfhoFsxFAn-tRIiostRWhbc0Tjh_7z4QcjW8xHzRZs6QHE1DVLSGzfxtw/exec';
  const REVIEW_URL = 'https://search.google.com/local/writereview?placeid=ChIJpZXcB0f15kcReG6Zc9onsis';
  const MAX_PER_HOUR = 3; // messages par appareil et par heure
  const MAX_CHARS = 1000;
  const SENT_KEY = 'ccFb.sent.v1';
  const DRAFT_KEY = 'ccFb.draft.v1';

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* navigation privée : on ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  const fab = document.createElement('button');
  fab.type = 'button';
  fab.id = 'ccFbBtn';
  fab.className = 'cc-fb-btn';
  fab.setAttribute('aria-label', 'Laisser un avis, une suggestion ou une réclamation');
  fab.setAttribute('aria-haspopup', 'dialog');
  fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17.5h-8L7.5 21v-3.5H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5z"/><path d="M7.5 10h9M7.5 13.2h5.5"/></svg><span class="cc-fb-label">Votre avis</span>';
  fab.title = 'Votre avis';
  document.querySelector('.brand-header').append(fab);

  let dlg = null;
  let sending = false;

  const GOOGLE_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  const reviewBlock = () => `<a class="cc-fb-review" href="${REVIEW_URL}" target="_blank" rel="noopener noreferrer" aria-label="Laissez-nous un avis sur Google">${GOOGLE_G}<span class="cc-fb-review-txt"><strong>Laissez-nous un avis sur Google</strong><span aria-hidden="true">★★★★★</span></span></a>`;

  function build() {
    dlg = document.createElement('dialog');
    dlg.id = 'ccFeedback';
    dlg.className = 'cc-fb-dialog';
    dlg.setAttribute('aria-label', 'Votre avis');
    dlg.innerHTML = `
      <div class="cc-fb-head"><h2>Votre avis compte</h2><button type="button" class="cc-fb-close" aria-label="Fermer">×</button></div>
      <div class="cc-fb-body">
        <p class="cc-fb-or"><span>ou écrivez-nous directement</span></p>
        <form class="cc-fb-form" novalidate>
          <fieldset class="cc-fb-type">
            <legend class="cc-fb-sr">Type de message</legend>
            <label><input type="radio" name="type" value="Réclamation" checked><span>Réclamation</span></label>
            <label><input type="radio" name="type" value="Suggestion"><span>Suggestion</span></label>
          </fieldset>
          <label class="cc-fb-field"><span>Votre message <em>(obligatoire)</em></span>
            <textarea name="message" rows="4" maxlength="${MAX_CHARS}" placeholder="Dites-nous ce qui s'est passé ou ce que vous aimeriez voir…"></textarea>
          </label>
          <div class="cc-fb-row">
            <label class="cc-fb-field"><span>Votre prénom <em>(facultatif)</em></span><input type="text" name="name" maxlength="80" autocomplete="given-name"></label>
            <label class="cc-fb-field"><span>Heure de la visite <em>(facultatif)</em></span><input type="text" name="visit" maxlength="80" placeholder="Ex. : aujourd'hui vers 14 h"></label>
          </div>
          <input class="cc-fb-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <p class="cc-fb-status" role="status" aria-live="polite"></p>
          <button type="submit" class="cc-fb-send">Envoyer</button>
        </form>
        <div class="cc-fb-thanks" hidden>
          <strong>Merci !</strong>
          <p>Votre message a bien été envoyé. Nous le lisons avec attention.</p>
          <button type="button" class="cc-fb-send cc-fb-done">Fermer</button>
        </div>
      </div>
      ${reviewBlock()}
      <p class="cc-fb-rgpd">Vos données servent uniquement à améliorer notre service. Nous ne répondons pas individuellement aux messages.</p>`;
    document.body.append(dlg);
    if (window.ccWatchFeedback) window.ccWatchFeedback(dlg);

    const form = dlg.querySelector('.cc-fb-form');
    const status = dlg.querySelector('.cc-fb-status');
    const send = dlg.querySelector('.cc-fb-send');
    const setStatus = (t, bad = true) => {
      status.textContent = t;
      status.classList.toggle('is-bad', bad && !!t);
    };

    dlg.addEventListener('click', (e) => {
      if (e.target === dlg || e.target.closest('.cc-fb-close') || e.target.closest('.cc-fb-done')) dlg.close();
    });
    // brouillon : le message n'est pas perdu si le client ferme la fenêtre ou perd la connexion
    form.addEventListener('input', () => {
      store.set(DRAFT_KEY, { message: form.message.value, name: form.name.value, visit: form.visit.value, type: form.type.value });
      setStatus('');
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const message = form.message.value.trim();
      if (message.length < 5) {
        setStatus('Merci d’écrire votre message (5 caractères minimum).');
        form.message.focus();
        return;
      }
      if (sending) return;
      if (form.website.value) {
        form.website.value = '';
        setStatus('Envoi bloqué. Vérifiez le message et réessayez.');
        return;
      }
      const history = store.get(SENT_KEY);
      const recent = (Array.isArray(history) ? history : []).filter((t) => Date.now() - t < 3600e3);
      if (recent.length >= MAX_PER_HOUR) {
        setStatus('Vous avez déjà envoyé plusieurs messages. Merci de réessayer un peu plus tard.');
        return;
      }
      if (!FEEDBACK_URL) {
        setStatus('L’envoi n’est pas disponible pour le moment.');
        return;
      }
      if (navigator.onLine === false) {
        setStatus('Pas de connexion. Réessayez plus tard : votre message est conservé.');
        return;
      }
      sending = true;
      const fields = [...form.querySelectorAll('input,textarea,button')];
      fields.forEach(field => { field.disabled = true; });
      send.textContent = 'Envoi…';
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      try {
        // Réponse lisible (CORS) : le script Google renvoie « ok » seulement si la ligne a bien été enregistrée.
        const res = await fetch(FEEDBACK_URL, {
          method: 'POST',
          body: new URLSearchParams({ type: form.type.value, message, name: form.name.value.trim(), visit: form.visit.value.trim(), website: '' }),
          signal: ctrl.signal,
        });
        const answer = (await res.text()).trim();
        if (res.ok && answer === 'ok') {
          store.set(SENT_KEY, [...recent, Date.now()]);
          done();
        } else if (answer === 'rate_limited' || answer === 'busy') {
          setStatus('Le service est très sollicité. Réessayez dans quelques minutes : votre message est conservé.');
        } else if (answer === 'invalid') {
          setStatus('Message refusé par le service. Vérifiez le texte puis réessayez.');
        } else {
          setStatus('Votre message n’a pas pu être enregistré. Réessayez plus tard : il est conservé.');
        }
      } catch (err) {
        // Réseau coupé, délai dépassé ou réponse illisible : on ne peut pas affirmer que le message est arrivé.
        setStatus('Envoi non confirmé. Vérifiez votre connexion et réessayez : votre message est conservé.');
      } finally {
        clearTimeout(timer);
        fields.forEach(field => { field.disabled = false; });
        sending = false;
        send.textContent = 'Envoyer';
      }
    });

    function done() {
      store.del(DRAFT_KEY);
      form.reset();
      setStatus('');
      form.hidden = true;
      dlg.querySelector('.cc-fb-or').hidden = true;
      dlg.querySelector('.cc-fb-thanks').hidden = false;
      if (dlg.open) dlg.querySelector('.cc-fb-done').focus();
    }
  }

  fab.addEventListener('click', () => {
    if (!dlg) build();
    const form = dlg.querySelector('.cc-fb-form');
    form.hidden = false;
    dlg.querySelector('.cc-fb-or').hidden = false;
    dlg.querySelector('.cc-fb-thanks').hidden = true;
    const d = store.get(DRAFT_KEY);
    if (d && !form.message.value) {
      form.message.value = d.message || '';
      form.name.value = d.name || '';
      form.visit.value = d.visit || '';
      const r = form.querySelector(`input[name="type"][value="${d.type === 'Suggestion' ? 'Suggestion' : 'Réclamation'}"]`);
      if (r) r.checked = true;
    }
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  });
})();
