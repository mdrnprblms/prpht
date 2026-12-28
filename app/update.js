/* Keeps an open app current. A home screen app stays in memory for days, so it never sees a new version
   by itself. This compares the page's own file versions (the ?v= numbers) with the live page's, on every
   return to the app and every ten minutes, and reloads when nothing would be lost.
   Only files named in the page itself count: scripts added later by beta.js are marked late, and are left out. */
(() => {
  const TRIED = 'prpht-update-tried',
    PLACE = 'prpht-update-place';
  const versions = doc =>
    [...doc.querySelectorAll('script[src*="?v="],link[href*="?v="]')]
      .filter(el => !el.async && !el.dataset.late)
      .map(el => el.getAttribute('src') || el.getAttribute('href'))
      .join(' ');
  const keep = (key, value) => {
    try {
      sessionStorage.setItem(key, value);
    } catch {}
  };
  const take = key => {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  };
  let ready = '',
    checked = Date.now(),
    touched = Date.now();

  // Half-typed text, a bet slip, an open sheet, a game or a sign-in step is never thrown away
  function busy() {
    const gate = document.getElementById('login'),
      splash = document.getElementById('splash');
    if (
      [
        ...document.querySelectorAll(
          'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea',
        ),
      ].some(el => el.value.trim())
    )
      return true;
    if (!splash.hidden) return true;
    if (!gate.hidden) return !!gate.querySelector('form:not([hidden]):not([data-step="email"])');
    if (typeof S === 'undefined' || window.Outbox?.waiting()) return true;
    const thread = document.getElementById('thread-host');
    const inChat = thread.childElementCount && !thread.inert;
    return S.bets.length > 0 || !!S.simulating || !!S.expanded || (document.getElementById('pager').inert && !inChat);
  }

  function apply() {
    if (!ready || document.hidden || Date.now() - touched < 60000 || busy()) return;
    // one try per version every ten minutes, in case an old copy is still being served somewhere
    const [tried, at] = (take(TRIED) || '').split('|');
    if (tried === ready && Date.now() - at < 600000) return;
    keep(TRIED, ready + '|' + Date.now());
    if (typeof S !== 'undefined') keep(PLACE, JSON.stringify({ page: S.page, thread: S.thread }));
    location.reload();
  }

  async function check() {
    if (document.hidden || Date.now() - checked < 20000) return apply();
    checked = Date.now();
    try {
      const res = await fetch(location.pathname, { cache: 'reload' }); // also replaces the stored copy
      if (!res.ok) return;
      const live = versions(new DOMParser().parseFromString(await res.text(), 'text/html'));
      ready = live && live !== versions(document) ? live : '';
    } catch {
      return;
    } // offline: try again later
    apply();
  }

  for (const type of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove'])
    addEventListener(
      type,
      () => {
        touched = Date.now();
      },
      { capture: true, passive: true },
    );
  // Coming back counts as untouched, so the refresh happens before anything is started
  const back = () => {
    if (!document.hidden) {
      touched = 0;
      check();
    }
  };
  document.addEventListener('visibilitychange', back);
  addEventListener('pageshow', e => {
    if (e.persisted) back();
  });
  setInterval(() => {
    if (ready) apply();
    if (Date.now() - checked >= 600000) check();
  }, 5000);

  /* After a refresh, return to the page and chat that were open. */
  window.returnToPlace = () => {
    const saved = take(PLACE);
    if (!saved) return;
    try {
      sessionStorage.removeItem(PLACE);
    } catch {}
    try {
      const { page, thread } = JSON.parse(saved);
      if (page > 0 && page < 4) goPage(page);
      if (thread) openThread(thread);
    } catch {}
  };
})();
