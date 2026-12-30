/* Beta only: notifications on this device. */
import { BRAND } from './brand.js';
import { HOOKS } from './hooks.js';
import { Social } from './server-social.js';

export function useServerPush(rpc) {
  /* ---- Notifications ---- */
  const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  const pushButton = () =>
    canPush && !Social.subscription
      ? '<button class="gb" data-act="friends.notify">Turn on notifications</button>'
      : '';
  const keyBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const b64 = buf =>
    btoa(String.fromCharCode(...new Uint8Array(buf)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  async function subscribe() {
    const reg = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    Social.subscription =
      (await reg.pushManager.getSubscription()) ||
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(BRAND.pushKey) }));
    await rpc('push_subscribe', {
      p_endpoint: Social.subscription.endpoint,
      p_p256dh: b64(Social.subscription.getKey('p256dh')),
      p_auth: b64(Social.subscription.getKey('auth')),
    });
    HOOKS.renderFriends();
  }
  if (canPush && Notification.permission === 'granted') subscribe().catch(() => {});

  Object.assign(Social, { pushButton, subscribe });
}
