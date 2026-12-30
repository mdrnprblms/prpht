/* Asks Cloudflare Turnstile whether a person is here, before a sign-in email is sent. Most people never see it:
   it only shows something to tick when it is unsure. The server does the checking; this only collects the answer. */
import { BRAND } from './brand.js';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const WAIT = 60000; // long enough to notice the tick box and use it
let loading = null;

function load() {
  loading ??= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.onload = () => ok(window.turnstile);
    s.onerror = () => {
      loading = null; // so the next try starts again
      s.remove();
      no(new Error('blocked'));
    };
    document.head.append(s);
  });
  return loading;
}

/* An answer works once, so every email asks for a new one. With none, the request goes without and the server decides. */
export async function human() {
  let turnstile;
  try {
    turnstile = await load();
  } catch {
    return {};
  }
  const box = document.createElement('div');
  box.className = 'human';
  document.body.append(box);
  let id, timer;
  try {
    const token = await new Promise((ok, no) => {
      timer = setTimeout(no, WAIT);
      id = turnstile.render(box, {
        sitekey: BRAND.humanKey,
        appearance: 'interaction-only',
        action: 'sign-in',
        callback: ok,
        'error-callback': no,
        'unsupported-callback': no,
      });
    });
    return { gotrue_meta_security: { captcha_token: token } };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
    if (id) turnstile.remove(id);
    box.remove();
  }
}
