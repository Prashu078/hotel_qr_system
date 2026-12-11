// ===== QR-Serve kitchen =====
const API_BASE = `http://${window.location.hostname}:5000/api`;
const LATE_AFTER_MIN = 15;

const $ = (id) => document.getElementById(id);

// Small DOM helper. Text always goes through textContent, so item names can never inject HTML.
function h(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
}

async function api(path, options) {
  const res = await adminFetch(path, options);
  let data = null;
  try { data = await res.json(); } catch (e) { /* no body */ }
  if (!res.ok) throw new Error((data && data.error) || 'Request failed (' + res.status + ')');
  return data;
}

// ===== New order sound (browsers need one click first, so it is behind a button) =====
let soundOn = false;
let audioCtx = null;

function beep() {
  if (!soundOn || !audioCtx) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + 0.5);
}

$('soundBtn').addEventListener('click', () => {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  audioCtx.resume();
  soundOn = !soundOn;
  $('soundBtn').textContent = soundOn ? 'Sound on' : 'Sound off';
  $('soundBtn').setAttribute('aria-pressed', String(soundOn));
  if (soundOn) beep();
});

// ===== Tickets =====
// One card per active order. Cards are updated in place, so nothing flickers
// and an order's items are fetched only once.
const cards = new Map();      // order_id -> { el, order, button, age }
const itemsCache = new Map(); // order_id -> items
let firstLoad = true;

function ageMinutes(created) {
  return Math.max(0, Math.floor((Date.now() - new Date(created).getTime()) / 60000));
}

function refreshAge(card) {
  const mins = ageMinutes(card.order.created_at);
  card.age.textContent = mins < 1 ? 'just now' : mins + ' min';
  card.age.classList.toggle('late', mins >= LATE_AFTER_MIN && card.order.status === 'pending');
}

function makeCard(order) {
  const el = h('article', 'ticket enter');
  el.addEventListener('animationend', (e) => {
    if (e.animationName === 'glow') el.classList.remove('enter');
  });

  const head = h('div', 't-head');
  const left = h('div');
  left.append(
    h('div', 't-table', 'Table ' + order.table_no),
    h('div', 't-meta', 'Order #' + order.order_id + ' at ' + new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
  );
  const age = h('span', 'age');
  head.append(left, age);

  const list = h('ul', 't-items');
  (itemsCache.get(order.order_id) || []).forEach((i) => {
    const li = h('li');
    li.append(h('b', null, String(i.quantity)), document.createTextNode(i.name));
    list.appendChild(li);
  });

  const button = h('button', 'act');
  button.addEventListener('click', () => advance(card));

  el.append(head, list, button);
  const card = { el, order, button, age };
  return card;
}

function updateCard(card, order) {
  card.order = order;
  const preparing = order.status === 'preparing';
  card.el.classList.toggle('preparing', preparing);
  card.button.textContent = preparing ? 'Mark served' : 'Start preparing';
  refreshAge(card);
}

async function advance(card) {
  const next = card.order.status === 'pending' ? 'preparing' : 'served';
  card.button.disabled = true;
  try {
    await api('/orders/' + card.order.order_id + '/status', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next })
    });
    await sync();
  } catch (err) {
    console.error(err);
    alert('Could not update the order: ' + err.message);
  } finally {
    card.button.disabled = false;
  }
}

async function sync() {
  try {
    const all = await api('/orders');
    const active = all
      .filter((o) => o.status === 'pending' || o.status === 'preparing')
      .sort((a, b) => a.order_id - b.order_id);

    // Items for orders we have not seen yet
    await Promise.all(active
      .filter((o) => !itemsCache.has(o.order_id))
      .map(async (o) => { itemsCache.set(o.order_id, await api('/orders/' + o.order_id)); }));

    // Drop tickets that are no longer active (served)
    const activeIds = new Set(active.map((o) => o.order_id));
    cards.forEach((card, id) => {
      if (!activeIds.has(id)) { card.el.remove(); cards.delete(id); }
    });

    // Add or update tickets
    let fresh = 0;
    active.forEach((o) => {
      let card = cards.get(o.order_id);
      if (!card) {
        card = makeCard(o);
        cards.set(o.order_id, card);
        if (firstLoad) card.el.classList.remove('enter'); else fresh++;
      }
      updateCard(card, o);
    });

    // Keep tickets in order (oldest first). appendChild/insertBefore only runs when something is out of place.
    const grid = $('grid');
    active.forEach((o, i) => {
      const el = cards.get(o.order_id).el;
      if (grid.children[i] !== el) grid.insertBefore(el, grid.children[i] || null);
    });

    const pending = active.filter((o) => o.status === 'pending').length;
    $('summary').textContent = active.length === 0
      ? 'All caught up'
      : pending + ' new, ' + (active.length - pending) + ' preparing';
    $('empty').hidden = active.length !== 0;
    $('conn').hidden = true;

    if (fresh > 0) beep();
    firstLoad = false;
  } catch (err) {
    console.error(err);
    $('conn').hidden = false;
  }
}

// Order age ticks up on its own, no server call needed
setInterval(() => cards.forEach(refreshAge), 20000);

sync();
setInterval(sync, 5000);
