// ===== QR-Serve customer app =====
const API_BASE = `http://${window.location.hostname}:5000/api`;

const params = new URLSearchParams(window.location.search);
const tableId = params.get('table');
const token = params.get('token');

const MAX_QTY = 20;
const CART_KEY = `qrserve-cart-${tableId}`;
const STATUS_TEXT = { pending: 'Order received', preparing: 'Being prepared', served: 'Served' };
const STATUS_INDEX = { pending: 0, preparing: 1, served: 2 };

const $ = (id) => document.getElementById(id);
const rupee = (n) => '₹' + Number(n).toLocaleString('en-IN');

// Small DOM helper. Text always goes through textContent, so menu names can never inject HTML.
function h(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

let menu = [];
const itemsById = new Map();
let cart = []; // { item_id, name, price, image, category, quantity }
let ordersTimer = null;

// ===== Item photos (with emoji fallback) =====
const EMOJI = [
  ['starter', '🥟'], ['main', '🍛'], ['bever', '🥤'], ['drink', '🥤'],
  ['dessert', '🍨'], ['sweet', '🍨'], ['bread', '🫓'], ['rice', '🍚'],
  ['pizza', '🍕'], ['burger', '🍔']
];
function emojiFor(category) {
  const c = String(category || '').toLowerCase();
  const hit = EMOJI.find(([key]) => c.includes(key));
  return hit ? hit[1] : '🍽️';
}

// Only allow http(s) links or plain relative paths like images/paneer-tikka.jpg
function safeImage(url) {
  if (!url) return '';
  const u = String(url).trim();
  if (/^https?:\/\//i.test(u)) return u;
  if (/^[\w\-./]+$/.test(u) && !u.includes('..')) return u;
  return '';
}

function buildThumb(item, extraClass) {
  const wrap = h('div', 'thumb' + (extraClass ? ' ' + extraClass : ''));
  const showEmoji = () => {
    wrap.classList.add('noimg');
    wrap.replaceChildren(h('span', 'thumb-emoji', emojiFor(item.category)));
  };
  const src = safeImage(item.image);
  if (!src) { showEmoji(); return wrap; }
  const img = document.createElement('img');
  img.alt = item.name;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener('error', showEmoji);
  img.src = src;
  wrap.appendChild(img);
  return wrap;
}

// ===== Toasts =====
function toast(msg, type) {
  const t = h('div', 'toast' + (type === 'error' ? ' error' : ''), msg);
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

// ===== Cart =====
function saveCart() { try { sessionStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* storage blocked */ } }
function loadSavedCart() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CART_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch (e) { return []; }
}
const qtyOf = (id) => (cart.find((c) => c.item_id === id) || { quantity: 0 }).quantity;
const cartCount = () => cart.reduce((s, c) => s + c.quantity, 0);
const cartTotal = () => cart.reduce((s, c) => s + c.price * c.quantity, 0);

function changeQty(item, delta, srcEl) {
  const existing = cart.find((c) => c.item_id === item.item_id);
  if (existing) {
    existing.quantity = Math.min(MAX_QTY, existing.quantity + delta);
    if (existing.quantity <= 0) cart = cart.filter((c) => c !== existing);
  } else if (delta > 0) {
    cart.push({ item_id: item.item_id, name: item.name, price: item.price, image: item.image, category: item.category, quantity: 1 });
  }
  if (delta > 0 && srcEl) flyToCart(srcEl);
  const ctrl = $('ctrl-' + item.item_id);
  if (ctrl) renderCtrl(item, ctrl, delta > 0);
  updateCartBar(delta > 0);
  if ($('cartOverlay').classList.contains('open')) renderCart();
  saveCart();
}

function updateCartBar(bump) {
  const bar = $('cartBar');
  const count = cartCount();
  $('cartCount').textContent = count;
  $('cartTotal').textContent = rupee(cartTotal());
  bar.classList.toggle('show', count > 0);
  if (bump) {
    bar.classList.remove('bump');
    void bar.offsetWidth; // restart the animation
    bar.classList.add('bump');
  }
}

// A small dot flies from the tapped button to the cart bar
function flyToCart(fromEl) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !fromEl.getBoundingClientRect) return;
  const a = fromEl.getBoundingClientRect();
  const startX = a.left + a.width / 2;
  const startY = a.top + a.height / 2;
  const endX = Math.max(14, (window.innerWidth - 692) / 2) + 40;
  const endY = window.innerHeight - 76 - 28;
  const dot = h('div', 'fly');
  dot.style.left = startX - 9 + 'px';
  dot.style.top = startY - 9 + 'px';
  document.body.appendChild(dot);
  const anim = dot.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${endX - startX}px, ${endY - startY}px) scale(.4)`, opacity: .85 }
    ],
    { duration: 520, easing: 'cubic-bezier(.5,0,.2,1)' }
  );
  anim.onfinish = () => dot.remove();
}

// ===== Menu =====
function renderCtrl(item, ctrl, animate) {
  const qty = qtyOf(item.item_id);
  ctrl.replaceChildren();
  if (qty === 0) {
    const add = h('button', 'add-btn', 'Add');
    add.setAttribute('aria-label', 'Add ' + item.name);
    add.addEventListener('click', (e) => changeQty(item, 1, e.currentTarget));
    ctrl.appendChild(add);
    return;
  }
  const stepper = h('div', 'stepper' + (animate ? ' pop' : ''));
  const minus = h('button', null, '−');
  minus.setAttribute('aria-label', 'Remove one ' + item.name);
  minus.addEventListener('click', () => changeQty(item, -1));
  const plus = h('button', 'plus', '+');
  plus.setAttribute('aria-label', 'Add one more ' + item.name);
  plus.addEventListener('click', (e) => changeQty(item, 1, e.currentTarget));
  stepper.append(minus, h('span', null, String(qty)), plus);
  ctrl.appendChild(stepper);
}

function buildRow(item, delay) {
  const row = h('article', 'item reveal');
  row.style.setProperty('--d', delay + 'ms');
  row.dataset.name = item.name.toLowerCase();
  const info = h('div', 'info');
  info.append(h('h3', 'name', item.name), h('p', 'price', rupee(item.price)));
  const ctrl = h('div', 'ctrl');
  ctrl.id = 'ctrl-' + item.item_id;
  row.append(buildThumb(item), info, ctrl);
  renderCtrl(item, ctrl, false);
  return row;
}

async function loadMenu() {
  const res = await fetch(`${API_BASE}/menu`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error('Unexpected menu response');

  menu = data.map((m) => ({ ...m, price: Number(m.price) }));
  itemsById.clear();
  menu.forEach((m) => itemsById.set(m.item_id, m));

  // Restore the cart saved for this table, dropping dishes that are no longer on the menu
  cart = loadSavedCart()
    .filter((c) => itemsById.has(c.item_id) && Number(c.quantity) > 0)
    .map((c) => {
      const m = itemsById.get(c.item_id);
      return { item_id: m.item_id, name: m.name, price: m.price, image: m.image, category: m.category, quantity: Math.min(MAX_QTY, Number(c.quantity)) };
    });

  const root = $('menu');
  const chips = $('chips');
  root.replaceChildren();
  chips.replaceChildren();

  if (menu.length === 0) {
    root.appendChild(emptyNote('The menu is empty right now', 'Please ask a staff member for help.'));
    return;
  }

  const groups = new Map();
  menu.forEach((m) => {
    const key = m.category || 'Others';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  });

  let idx = 0;
  groups.forEach((items, name) => {
    const section = h('section', 'cat');
    section.dataset.idx = idx;
    section.id = 'cat-' + idx;

    const title = h('h2', 'cat-title reveal');
    title.append(document.createTextNode(name), h('small', null, items.length === 1 ? '1 dish' : items.length + ' dishes'));
    section.appendChild(title);
    items.forEach((item, i) => section.appendChild(buildRow(item, (i % 4) * 60)));
    root.appendChild(section);

    const chip = h('button', 'chip', name);
    chip.dataset.idx = idx;
    chip.addEventListener('click', () => section.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    chips.appendChild(chip);
    idx++;
  });

  updateCartBar(false);
  setupReveal();
  setupSpy();
}

function emptyNote(title, text) {
  const n = h('div', 'note');
  n.append(h('strong', null, title), document.createTextNode(text));
  return n;
}

// ===== Scroll behaviour =====
function setupReveal() {
  const els = document.querySelectorAll('.reveal:not(.in)');
  if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
  els.forEach((e) => io.observe(e));
}

let activeIdx = null;
function setActiveChip(idx) {
  if (String(idx) === String(activeIdx)) return;
  activeIdx = idx;
  const bar = $('chips');
  bar.querySelectorAll('.chip').forEach((c) => {
    const on = c.dataset.idx === String(idx);
    c.classList.toggle('active', on);
    if (on) bar.scrollTo({ left: c.offsetLeft - bar.clientWidth / 2 + c.offsetWidth / 2, behavior: 'smooth' });
  });
}

function setupSpy() {
  const sections = document.querySelectorAll('.cat');
  if (!('IntersectionObserver' in window) || sections.length === 0) return;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) setActiveChip(en.target.dataset.idx); });
  }, { rootMargin: '-130px 0px -60% 0px' });
  sections.forEach((s) => io.observe(s));
  setActiveChip(0);
}

// Hero shrinks away and the table number moves into the top bar as you scroll
let ticking = false;
window.addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = window.scrollY;
    document.documentElement.style.setProperty('--p', Math.min(1, y / 170).toFixed(3));
    $('topbar').classList.toggle('scrolled', y > 8);
    ticking = false;
  });
}, { passive: true });

// ===== Search =====
$('searchInput').addEventListener('input', (e) => {
  const q = e.target.value.trim().toLowerCase();
  let any = false;
  document.querySelectorAll('.cat').forEach((sec) => {
    let visible = 0;
    sec.querySelectorAll('.item').forEach((row) => {
      const show = !q || row.dataset.name.includes(q);
      row.hidden = !show;
      if (show) visible++;
    });
    sec.hidden = visible === 0;
    const count = sec.querySelector('.cat-title small');
    if (count) count.textContent = visible === 1 ? '1 dish' : visible + ' dishes';
    if (visible) any = true;
  });
  const note = $('noResults');
  note.hidden = any || !q;
  if (!any && q) note.replaceChildren(h('strong', null, 'No dishes match "' + e.target.value.trim() + '"'), document.createTextNode('Try a shorter word.'));
});

// ===== Sheets =====
function openSheet(id) {
  $(id).classList.add('open');
  document.body.classList.add('lock');
}
function closeSheet(id) {
  $(id).classList.remove('open');
  if (id === 'ordersOverlay') clearInterval(ordersTimer);
  if (!document.querySelector('.overlay.open')) document.body.classList.remove('lock');
}
document.querySelectorAll('.overlay').forEach((o) => {
  o.addEventListener('click', (e) => { if (e.target === o) closeSheet(o.id); });
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.querySelectorAll('.overlay.open').forEach((o) => closeSheet(o.id));
});

// ===== Cart sheet =====
function renderCart() {
  const box = $('cartItems');
  box.replaceChildren();
  if (cart.length === 0) {
    box.appendChild(emptyNote('Your cart is empty', 'Add a dish from the menu to get started.'));
  }
  cart.forEach((c) => {
    const item = itemsById.get(c.item_id) || c;
    const row = h('div', 'cart-row');
    const info = h('div', 'info');
    info.append(h('p', 'name', c.name), h('p', 'unit', rupee(c.price) + ' each'));

    const stepper = h('div', 'stepper sm');
    const minus = h('button', null, '−');
    minus.setAttribute('aria-label', 'Remove one ' + c.name);
    minus.addEventListener('click', () => changeQty(item, -1));
    const plus = h('button', 'plus', '+');
    plus.setAttribute('aria-label', 'Add one more ' + c.name);
    plus.addEventListener('click', () => changeQty(item, 1));
    stepper.append(minus, h('span', null, String(c.quantity)), plus);

    row.append(buildThumb(c, 'mini'), info, stepper, h('span', 'line-total', rupee(c.price * c.quantity)));
    box.appendChild(row);
  });
  $('cartModalTotal').textContent = rupee(cartTotal());
  $('placeOrderBtn').disabled = cart.length === 0;
}

function openCart() { renderCart(); openSheet('cartOverlay'); }

async function placeOrder() {
  if (cart.length === 0) return;
  const btn = $('placeOrderBtn');
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Placing your order...';
  try {
    // Only item and quantity are sent. The server reads prices from the database.
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        table_id: tableId,
        token,
        items: cart.map((i) => ({ item_id: i.item_id, quantity: i.quantity }))
      })
    });
    const data = await res.json();
    if (res.ok) {
      cart = [];
      saveCart();
      menu.forEach((m) => { const c = $('ctrl-' + m.item_id); if (c) renderCtrl(m, c, false); });
      updateCartBar(false);
      closeSheet('cartOverlay');
      toast('Order #' + data.order_id + ' placed');
      openOrders();
    } else {
      toast(data.error || 'Could not place your order', 'error');
    }
  } catch (err) {
    console.error(err);
    toast("Can't reach the server. Check your WiFi and try again.", 'error');
  } finally {
    btn.textContent = label;
    btn.disabled = cart.length === 0;
  }
}

// ===== Service requests =====
async function sendServiceRequest(type, btn) {
  const label = btn.querySelector('span');
  const original = label.textContent;
  btn.disabled = true;
  try {
    const res = await fetch(`${API_BASE}/service`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table_id: tableId, token, type })
    });
    const data = await res.json();
    if (res.ok) {
      toast(type === 'waiter' ? 'A waiter is on the way' : 'Bill request sent');
      label.textContent = 'Sent';
      // Stops accidental repeat taps from flooding the staff screen
      setTimeout(() => { label.textContent = original; btn.disabled = false; }, 20000);
    } else {
      toast(data.error || 'Could not send your request', 'error');
      btn.disabled = false;
    }
  } catch (err) {
    console.error(err);
    toast("Can't reach the server. Check your WiFi and try again.", 'error');
    btn.disabled = false;
  }
}

// ===== My orders =====
function buildOrder(o) {
  const idx = STATUS_INDEX[o.status] ?? 0;
  const block = h('div', 'order');

  const head = h('div', 'order-head');
  head.append(h('strong', null, 'Order #' + o.order_id), h('span', 'pill pill-' + o.status, STATUS_TEXT[o.status] || o.status));

  const list = h('ul', 'order-items');
  o.items.forEach((i) => list.appendChild(h('li', null, i.quantity + ' x ' + i.name)));

  const track = h('div', 'track');
  for (let i = 0; i < 3; i++) {
    const done = i < idx || (i === idx && idx === 2);
    const state = done ? 'done' : (i === idx ? 'now' : '');
    track.appendChild(h('span', 'dot ' + state, done ? '✓' : ''));
    if (i < 2) track.appendChild(h('span', 'bar ' + (i < idx ? 'done' : '')));
  }
  const labels = h('div', 'track-labels');
  ['Received', 'Preparing', 'Served'].forEach((t) => labels.appendChild(h('span', null, t)));

  block.append(head, list, track, labels, h('p', 'order-total', 'Total ' + rupee(o.total)));
  return block;
}

async function loadMyOrders() {
  const box = $('ordersList');
  try {
    const res = await fetch(`${API_BASE}/orders/table/${encodeURIComponent(tableId)}?token=${encodeURIComponent(token)}`);
    const orders = await res.json();
    if (!res.ok) { box.replaceChildren(emptyNote("Can't show your orders", orders.error || 'Please try again.')); return; }
    if (orders.length === 0) { box.replaceChildren(emptyNote('No orders yet', 'Order something and it will show up here.')); return; }
    box.replaceChildren(...orders.map(buildOrder));
  } catch (err) {
    console.error(err);
    box.replaceChildren(emptyNote("Can't reach the server", 'Check your WiFi and try again.'));
  }
}

function openOrders() {
  openSheet('ordersOverlay');
  loadMyOrders();
  clearInterval(ordersTimer);
  ordersTimer = setInterval(loadMyOrders, 5000); // runs only while the sheet is open
}

// ===== Wiring =====
$('cartBar').addEventListener('click', openCart);
$('closeCartBtn').addEventListener('click', () => closeSheet('cartOverlay'));
$('placeOrderBtn').addEventListener('click', placeOrder);
$('myOrdersBtn').addEventListener('click', openOrders);
$('closeOrdersBtn').addEventListener('click', () => closeSheet('ordersOverlay'));
$('callWaiterBtn').addEventListener('click', (e) => sendServiceRequest('waiter', e.currentTarget));
$('requestBillBtn').addEventListener('click', (e) => sendServiceRequest('bill', e.currentTarget));

// ===== Start =====
function showInvalid() {
  document.body.classList.add('invalid-mode');
  $('invalid').hidden = false;
}

function showLoadError() {
  const box = h('div', 'note');
  box.append(h('strong', null, "Can't reach the kitchen right now"), document.createTextNode('Check your WiFi and try again.'));
  const retry = h('button', 'retry', 'Try again');
  retry.addEventListener('click', () => window.location.reload());
  box.append(document.createElement('br'), retry);
  $('menu').replaceChildren(box);
}

async function init() {
  if (!tableId || !token) { showInvalid(); return; }
  try {
    const res = await fetch(`${API_BASE}/tables/verify/${encodeURIComponent(token)}`);
    if (!res.ok) { showInvalid(); return; }
    const table = await res.json();
    if (String(table.table_id) !== String(tableId)) { showInvalid(); return; }

    const label = 'Table ' + table.table_no;
    $('heroTable').textContent = label;
    $('heroTable').classList.add('locked');
    $('heroLine').textContent = 'Order from your seat. We will bring it over.';
    $('tableChip').textContent = label;
    await loadMenu();
  } catch (err) {
    console.error(err);
    showLoadError();
  }
}

init();