/* Login screen for the demo. A front-end gate only: it keeps casual visitors out,
   but the app files are still served publicly. The app loads after sign-in. */
(() => {
  // SHA-256 of "username:password"
  const HASH = 'd6bd2e9c94bc6afc2fba21d7a1bf0203f8b30bebeecce2edbf2fa75c108e178c';
  const KEY = 'prpht-auth';
  const gate = document.getElementById('login');

  function start() {
    gate.remove();
    document.querySelector('.stage').hidden = false;
    for (const f of [
      'data',
      'brand',
      'rules',
      'games',
      'background',
      'hooks',
      'helpers',
      'state',
      'dialogs',
      'actions',
      'pager',
      'page-foryou',
      'page-slip',
      'page-fixtures',
      'pages',
      'sheets',
      'demo-groups',
      'demo-slip',
      'demo-friends',
      'demo-feed',
      'demo',
      'main',
      'invites',
    ]) {
      const s = document.createElement('script');
      s.src = f + '.js?v=2e2fddba';
      s.async = false; // keep execution order
      document.body.appendChild(s);
    }
  }

  // Hashing needs HTTPS (or localhost)
  if (!window.isSecureContext) {
    location.replace('https://' + location.host + location.pathname + location.search);
    return;
  }

  let saved;
  try {
    saved = sessionStorage.getItem(KEY);
  } catch {}
  if (saved === HASH) return start();

  let theme = new URLSearchParams(location.search).get('theme');
  if (theme !== 'dark' && theme !== 'light') {
    try {
      theme = localStorage.getItem('prpht-theme');
    } catch {}
  }
  if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

  const form = gate.querySelector('form'),
    user = form.elements.username,
    pass = form.elements.password;
  const error = gate.querySelector('[role=alert]');
  gate.hidden = false;

  form.addEventListener('input', () => {
    error.textContent = '';
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const text = user.value.trim().toLowerCase() + ':' + pass.value;
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    const hash = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
    if (hash !== HASH) {
      error.textContent = 'Wrong username or password. Try again.';
      pass.value = '';
      pass.focus();
      return;
    }
    try {
      sessionStorage.setItem(KEY, HASH);
    } catch {}
    start();
  });
})();
