// ===== QR-Serve staff sign in (shared by the admin and kitchen pages) =====
// Staff type the admin key once per browser tab. It is sent as the x-admin-key header.
// The customer page does not use this file.
(function () {
  const STORE = 'qrserve-admin-key';
  const API = `http://${window.location.hostname}:5000/api`;

  let key = '';
  try { key = sessionStorage.getItem(STORE) || ''; } catch (e) { /* storage blocked */ }
  let pending = null; // one sign-in box is shared by every request that is waiting

  const style = document.createElement('style');
  style.textContent = `
    .qs-login { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 16px;
      background: rgba(21,18,46,.94); font-family: 'Bricolage Grotesque', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
    .qs-card { width: min(100%, 360px); display: flex; flex-direction: column; gap: 12px; padding: 26px;
      border-radius: 20px; background: #fff; color: #221E4A; }
    .qs-card h2 { font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; }
    .qs-card p { color: #4A4670; font-size: .95rem; }
    .qs-card input { padding: 12px; border: 1.5px solid #E1DFEE; border-radius: 10px; color: #221E4A;
      font-family: inherit; font-size: 1rem; font-weight: 600; }
    .qs-card input:focus { outline: 3px solid #F2A900; outline-offset: 1px; border-color: #221E4A; }
    .qs-card button { padding: 13px; border: none; border-radius: 12px; background: #F2A900; color: #221E4A;
      font-family: inherit; font-size: 1rem; font-weight: 800; cursor: pointer; }
    .qs-card .qs-err { color: #B3205A; min-height: 1.2em; font-weight: 600; }
  `;
  document.head.appendChild(style);

  function line(tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }

  function askForKey(message) {
    if (pending) return pending;
    pending = new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'qs-login';
      const form = document.createElement('form');
      form.className = 'qs-card';

      const input = document.createElement('input');
      input.type = 'password';
      input.placeholder = 'Admin key';
      input.autocomplete = 'off';
      input.required = true;
      input.setAttribute('aria-label', 'Admin key');

      const button = document.createElement('button');
      button.type = 'submit';
      button.textContent = 'Continue';

      form.append(
        line('h2', 'Staff sign in'),
        line('p', 'Enter the admin key to open this page.'),
        input,
        line('p', message || '', 'qs-err'),
        button
      );
      overlay.appendChild(form);
      document.body.appendChild(overlay);
      input.focus();

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const typed = input.value.trim();
        if (!typed) return;
        key = typed;
        try { sessionStorage.setItem(STORE, key); } catch (err) { /* storage blocked */ }
        overlay.remove();
        pending = null;
        resolve();
      });
    });
    return pending;
  }

  // Use this instead of fetch() for any staff API call.
  // A 401 means the key was missing or wrong, so ask again and retry the same request.
  window.adminFetch = async function (path, options) {
    let message = '';
    for (;;) {
      if (!key) await askForKey(message);
      const used = key;
      const headers = Object.assign({}, options && options.headers, { 'x-admin-key': used });
      const res = await fetch(API + path, Object.assign({}, options, { headers }));
      if (res.status !== 401) return res;
      if (key === used) {
        key = '';
        try { sessionStorage.removeItem(STORE); } catch (e) { /* storage blocked */ }
      }
      message = 'That key is not correct. Try again.';
    }
  };
})();