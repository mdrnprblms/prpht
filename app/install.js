/* Putting prpht on the home screen. Android has an install button; on iPhone only the person can do it,
   so they are told how. Loaded before sign-in, so it can be done before signing in to the installed app. */
window.Install = (() => {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /android/i.test(ua);
  const HIDE = 'prpht-install-hidden';
  const HOW = `Tap the Share button in your browser, then Add to Home Screen. If it is not there, open ${BRAND.site}/beta in Safari.`;
  let offer = null,
    card = null; // offer: the browser's own install prompt

  const hidden = () => {
    try {
      return !!localStorage.getItem(HIDE);
    } catch {
      return false;
    }
  };
  const close = () => {
    card?.remove();
    card = null;
    try {
      localStorage.setItem(HIDE, '1');
    } catch {}
  };
  async function install() {
    if (!offer) return;
    const o = offer;
    offer = null;
    close();
    o.prompt();
  }

  function show() {
    if (installed || card || hidden() || !(ios || offer)) return;
    card = document.createElement('div');
    card.className = 'install';
    card.setAttribute('role', 'region');
    card.setAttribute('aria-label', 'Add prpht to your home screen');
    card.innerHTML = `<div><b>Add prpht to your home screen</b><span>${offer ? 'Opens full screen, like any other app.' : HOW}</span></div>
      ${offer ? '<button class="go" data-install>Install</button>' : ''}<button data-install-close>${offer ? 'Not now' : 'Got it'}</button>`;
    document.body.appendChild(card);
  }

  const style = document.createElement('style');
  style.textContent = `.install{position:fixed;z-index:200;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 76px);max-width:420px;margin:0 auto;
      display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:flex-end;padding:14px;border-radius:16px;background:var(--cell);color:var(--label);box-shadow:0 8px 30px rgba(0,0,0,.25)}
    .install div{flex:1 1 100%}.install b{display:block;font-size:.8824rem}.install span{display:block;font-size:.7647rem;line-height:1.4;color:var(--label2);margin-top:4px}
    .install button{min-height:44px;padding:0 16px;border-radius:99px;font-size:.8235rem;font-weight:700;color:var(--brand-text)}
    .install button.go{background:var(--accent);color:var(--on-accent)}`;
  document.head.appendChild(style);

  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    offer = e;
    if (android) show();
  });
  addEventListener('appinstalled', () => {
    offer = null;
    close();
  });
  document.addEventListener('click', e => {
    if (e.target.closest('[data-install]')) install();
    else if (e.target.closest('[data-install-close]')) close();
  });
  if (ios) show();
  // The emailed link opens the browser, which signs in there and not here.
  if (installed) {
    const hint = document.querySelector('form[data-step="code"] .hint');
    if (hint)
      hint.textContent = 'Type the code from your email here. The link in it signs in your browser, not this app.';
  }

  /* The account page's own entry, for anyone who closed the card. */
  const section = () =>
    installed || !(ios || offer)
      ? ''
      : formSec(
          'Home screen',
          offer
            ? '<button class="rw" data-install>Add prpht to your home screen</button>'
            : `<div class="rw" style="font-size:.7647rem;line-height:1.4">${HOW}</div>`,
          'Notifications on iPhone only work from the home screen.',
        );
  return { section };
})();
