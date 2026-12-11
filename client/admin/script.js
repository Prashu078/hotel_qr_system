// ===== QR-Serve admin =====
const API_BASE = `http://${window.location.hostname}:5000/api`;

const $ = (id) => document.getElementById(id);
const rupee = (n) => '₹' + Number(n).toLocaleString('en-IN');
const timeOf = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

// Small DOM helper. Text always goes through textContent, so names can never inject HTML.
function h(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

// Fetch helper: returns JSON, throws an Error with the server's message when the request fails
async function api(path, options) {
  const res = await adminFetch(path, options);
  let data = null;
  try { data = await res.json(); } catch (e) { /* response had no body */ }
  if (!res.ok) throw new Error((data && data.error) || 'Request failed (' + res.status + ')');
  return data;
}
const send = (path, body, method) => api(path, {
  method: method || 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});

function toast(msg, type) {
  const t = h('div', 'toast' + (type === 'error' ? ' error' : ''), msg);
  $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

// Photos are stored as "images/x.jpg" (relative to client/) or a full web link.
// This page lives in client/admin/, so relative paths need "../".
function imageSrc(url) {
  const u = String(url || '').trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u)) return u;
  if (/^[\w\-./]+$/.test(u) && !u.includes('..')) return '../' + u;
  return '';
}

function thumbEl(url, alt) {
  const wrap = h('div', 'thumb');
  const fallback = () => wrap.replaceChildren(h('span', 'thumb-emoji', '🍽️'));
  const src = imageSrc(url);
  if (!src) { fallback(); return wrap; }
  const img = document.createElement('img');
  img.alt = alt || '';
  img.loading = 'lazy';
  img.addEventListener('error', fallback);
  img.src = src;
  wrap.appendChild(img);
  return wrap;
}

// ===== Tabs =====
let activeTab = 'menuTab';
function showTab(id) {
  activeTab = id;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === id));
  if (id === 'menuTab') loadMenu();
  if (id === 'tablesTab') loadTables();
  if (id === 'ordersTab') renderOrders();
  if (id === 'requestsTab') renderRequests();
}
$('tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) showTab(tab.dataset.tab);
});

// ===================== MENU =====================
let menu = [];

async function loadMenu() {
  try {
    menu = await api('/menu');
    fillCategoryField();
    renderMenu();
  } catch (err) {
    console.error(err);
    $('menuList').replaceChildren(h('div', 'empty', "Couldn't load the menu. Is the server running?"));
  }
}

// Category list is built from dishes already on the menu (needs cat_id from the server).
// If it is not available, fall back to a plain Category ID box.
function fillCategoryField() {
  const box = $('catField');
  const previous = box.querySelector('select, input') ? box.querySelector('select, input').value : '';
  const cats = new Map();
  menu.forEach((m) => { if (m.cat_id != null && m.category) cats.set(String(m.cat_id), m.category); });

  const label = h('label', null, 'Category');
  label.htmlFor = 'itemCat';
  box.replaceChildren(label);

  if (cats.size === 0) {
    const input = document.createElement('input');
    input.id = 'itemCat'; input.type = 'number'; input.min = '1'; input.required = true;
    input.placeholder = 'Category ID';
    box.appendChild(input);
    return;
  }
  const select = document.createElement('select');
  select.id = 'itemCat'; select.required = true;
  cats.forEach((name, id) => {
    const opt = h('option', null, name);
    opt.value = id;
    select.appendChild(opt);
  });
  if (previous && cats.has(previous)) select.value = previous;
  box.appendChild(select);
}

function renderMenu() {
  const list = $('menuList');
  list.replaceChildren();
  $('menuCount').textContent = menu.length ? (menu.length === 1 ? '1 dish' : menu.length + ' dishes') : '';
  if (menu.length === 0) {
    list.appendChild(h('div', 'empty', 'No dishes yet. Add your first one above.'));
    return;
  }
  menu.forEach((item) => {
    const row = h('div', 'row');
    const info = h('div', 'info');
    info.append(h('p', 'name', item.name), h('p', 'meta', item.category || 'No category'));
    const remove = h('button', 'btn danger sm', 'Remove');
    remove.addEventListener('click', () => removeItem(item));
    row.append(thumbEl(item.image, item.name), info, h('span', 'amount', rupee(item.price)), remove);
    list.appendChild(row);
  });
}

async function removeItem(item) {
  if (!confirm('Remove "' + item.name + '" from the menu?\nPast orders keep their history.')) return;
  try {
    await api('/menu/' + item.item_id, { method: 'DELETE' });
    toast('Removed ' + item.name);
    loadMenu();
  } catch (err) {
    toast(err.message, 'error');
  }
}

$('itemImage').addEventListener('input', () => {
  const box = $('imagePreview');
  box.replaceChildren();
  const src = imageSrc($('itemImage').value);
  if (!src) return;
  const img = document.createElement('img');
  img.alt = '';
  img.addEventListener('error', () => box.replaceChildren());
  img.src = src;
  box.appendChild(img);
});

$('addItemForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    name: $('itemName').value.trim(),
    price: $('itemPrice').value,
    cat_id: $('itemCat').value,
    image: $('itemImage').value.trim()
  };
  try {
    await send('/menu', body);
    toast('Added ' + body.name);
    e.target.reset();
    $('imagePreview').replaceChildren();
    loadMenu();
  } catch (err) {
    toast(err.message, 'error');
  }
});

// ===================== TABLES & QR =====================
let tables = [];

async function loadTables() {
  try {
    tables = await api('/tables');
    renderTables();
  } catch (err) {
    console.error(err);
    $('tableList').replaceChildren(h('div', 'empty', "Couldn't load tables. Is the server running?"));
  }
}

function renderTables() {
  const grid = $('tableList');
  grid.replaceChildren();
  $('tableCount').textContent = tables.length ? (tables.length === 1 ? '1 table' : tables.length + ' tables') : '';
  if (tables.length === 0) {
    grid.appendChild(h('div', 'empty', 'No tables yet. Add Table 1 above to get its QR code.'));
    return;
  }
  tables.forEach((t) => {
    const card = h('div', 'table-card');
    const title = h('div');
    title.append(h('strong', null, 'Table ' + t.table_no), document.createElement('br'), h('span', null, t.status || 'available'));
    const btn = h('button', 'btn dark sm', 'Show QR');
    btn.addEventListener('click', () => showQR(t));
    card.append(title, btn);
    grid.appendChild(card);
  });
}

$('addTableForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const table_no = $('tableNo').value.trim();
  if (tables.some((t) => String(t.table_no) === table_no)) {
    toast('Table ' + table_no + ' already exists', 'error');
    return;
  }
  try {
    await send('/tables', { table_no });
    toast('Table ' + table_no + ' added');
    e.target.reset();
    loadTables();
  } catch (err) {
    toast(err.message, 'error');
  }
});

function openQr() { $('qrOverlay').classList.add('open'); }
function closeQr() { $('qrOverlay').classList.remove('open'); }

async function showQR(t) {
  try {
    const d = await api('/tables/' + t.table_id + '/qr');
    $('qrTitle').textContent = 'Table ' + d.table_no;
    $('qrImg').src = d.qrImage;
    $('qrLink').value = d.menuUrl;
    $('qrDownload').href = d.qrImage;
    $('qrDownload').download = 'qr-serve-table-' + d.table_no + '.png';
    openQr();
  } catch (err) {
    toast(err.message, 'error');
  }
}

$('copyLinkBtn').addEventListener('click', async () => {
  const input = $('qrLink');
  try {
    await navigator.clipboard.writeText(input.value);
  } catch (err) {
    // clipboard API needs https or localhost, so fall back to the old way
    input.select();
    document.execCommand('copy');
  }
  toast('Link copied');
});
$('closeQrBtn').addEventListener('click', closeQr);
$('qrOverlay').addEventListener('click', (e) => { if (e.target === $('qrOverlay')) closeQr(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeQr(); });

// ===================== ORDERS & REQUESTS (auto refresh) =====================
let orders = [];
let requests = [];
const REQUEST_LABELS = { waiter: 'Call waiter', bill: 'Bill request', water: 'Water request' };
const SHOW_LIMIT = 40;

function setBadge(id, count) {
  const el = $(id);
  el.textContent = count;
  el.hidden = count === 0;
}

function renderOrders() {
  const list = $('orderList');
  list.replaceChildren();
  if (orders.length === 0) {
    list.appendChild(h('div', 'empty', 'No orders yet. They will appear here as soon as a customer orders.'));
    return;
  }
  orders.slice(0, SHOW_LIMIT).forEach((o) => {
    const row = h('div', 'row');
    const info = h('div', 'info');
    info.append(h('p', 'name', 'Order #' + o.order_id + ', Table ' + o.table_no), h('p', 'meta', timeOf(o.created_at)));

    const seg = h('div', 'seg');
    ['pending', 'preparing', 'served'].forEach((s) => {
      const b = h('button', s + (o.status === s ? ' on' : ''), s.charAt(0).toUpperCase() + s.slice(1));
      b.addEventListener('click', () => { if (o.status !== s) setOrderStatus(o.order_id, s); });
      seg.appendChild(b);
    });
    row.append(info, h('span', 'amount', rupee(o.total)), seg);
    list.appendChild(row);
  });
  if (orders.length > SHOW_LIMIT) list.appendChild(h('div', 'empty', 'Showing the latest ' + SHOW_LIMIT + ' orders.'));
}

async function setOrderStatus(id, status) {
  try {
    await send('/orders/' + id + '/status', { status }, 'PUT');
    poll();
  } catch (err) {
    toast(err.message, 'error');
  }
}

function renderRequests() {
  const list = $('requestList');
  list.replaceChildren();
  if (requests.length === 0) {
    list.appendChild(h('div', 'empty', 'No service requests yet.'));
    return;
  }
  // Pending first, then done (the sort is stable, so newest stays on top within each group)
  const sorted = requests.slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1));
  sorted.slice(0, SHOW_LIMIT).forEach((r) => {
    const row = h('div', 'row' + (r.status === 'done' ? ' done' : ''));
    const info = h('div', 'info');
    info.append(h('p', 'name', 'Table ' + r.table_no + ': ' + (REQUEST_LABELS[r.type] || 'Request')), h('p', 'meta', timeOf(r.created_at)));
    row.append(info, h('span', 'pill pill-' + r.status, r.status));
    if (r.status === 'pending') {
      const done = h('button', 'btn sm', 'Mark done');
      done.addEventListener('click', () => markRequestDone(r.req_id));
      row.appendChild(done);
    }
    list.appendChild(row);
  });
}

async function markRequestDone(id) {
  try {
    await send('/service/' + id + '/status', { status: 'done' }, 'PUT');
    poll();
  } catch (err) {
    toast(err.message, 'error');
  }
}

// One refresh updates both badges, and redraws whichever list is on screen
async function poll() {
  try {
    const [o, r] = await Promise.all([api('/orders'), api('/service')]);
    orders = o;
    requests = r;
    setBadge('ordersBadge', orders.filter((x) => x.status === 'pending').length);
    setBadge('requestsBadge', requests.filter((x) => x.status === 'pending').length);
    if (activeTab === 'ordersTab') renderOrders();
    if (activeTab === 'requestsTab') renderRequests();
  } catch (err) {
    console.error(err);
  }
}

// ===== Start =====
loadMenu();
poll();
setInterval(poll, 5000);
