'use strict';
/* =========================================================
   Fastback File — owner dashboard
   All data stays in this browser (localStorage).
   ========================================================= */

const STORE = 'fastback-file.v2';
const LEGACY = 'fastback-file.records.v1';
const THEME = 'fastback-file.theme';
const KINDS = ['Fuel', 'Service', 'Mod', 'Mileage', 'Reminder'];
const KIND_LABEL = { Fuel: 'Fill-up', Service: 'Service', Mod: 'Mod', Mileage: 'Odometer', Reminder: 'Reminder' };
const DAY = 864e5;
const MONTH_DAYS = 30.4375;

const PAINTS = {
  white:  { label: 'White',  paint: '#f2f2ee', hi: '#ffffff', lo: '#b4b8ba' },
  silver: { label: 'Silver', paint: '#c3c8cc', hi: '#eef1f3', lo: '#7d858b' },
  gray:   { label: 'Gray',   paint: '#5d6469', hi: '#8a9399', lo: '#30363a' },
  black:  { label: 'Black',  paint: '#1d2124', hi: '#4a5157', lo: '#0a0c0d' },
  red:    { label: 'Red',    paint: '#d42a20', hi: '#ff5b4d', lo: '#7d120c' },
  blue:   { label: 'Blue',   paint: '#1f5fb8', hi: '#4f8fe6', lo: '#0f2f61' },
  yellow: { label: 'Yellow', paint: '#f2c230', hi: '#ffe27a', lo: '#a37a07' },
  orange: { label: 'Orange', paint: '#ec6a1f', hi: '#ff9a55', lo: '#8f3407' },
  green:  { label: 'Green',  paint: '#2f6b4f', hi: '#4f9d78', lo: '#173a2a' },
};

// Starter intervals — typical values, meant to be edited to match the owner's manual.
const DEFAULT_PLAN = [
  { id: 'oil',     label: 'Oil & filter',      mi: 10000, months: 12 },
  { id: 'rotate',  label: 'Tire rotation',     mi: 7500,  months: null },
  { id: 'cabin',   label: 'Cabin air filter',  mi: 20000, months: null },
  { id: 'engair',  label: 'Engine air filter', mi: 30000, months: null },
  { id: 'brakefl', label: 'Brake fluid',       mi: null,  months: 36 },
  { id: 'wipers',  label: 'Wiper blades',      mi: null,  months: 12 },
];
const DEFAULT_PROFILE = { name: 'Mustang', color: 'white', region: 'North Carolina', plate: '', vin: '', boughtOn: '', boughtMi: null };

const ICONS = {
  Fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M7 8h5M15 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  Service: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4Z"/>',
  Mod: '<path d="M12 2l2.4 5.6L20 8.2l-4.3 3.9L17 18l-5-3-5 3 1.3-5.9L4 8.2l5.6-.6Z"/>',
  Mileage: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/><circle cx="12" cy="18" r="1.4"/>',
  Reminder: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="M13.5 6.5l4 4"/>',
  del: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
};

/* ---------------- helpers ---------------- */
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const money = (n, d = 2) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d });
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const isoDate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => isoDate(new Date());
const addMonths = (s, n) => { const d = parseDate(s); d.setMonth(d.getMonth() + n); return isoDate(d); };
const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / DAY);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const niceDate = s => { const d = parseDate(s); return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
const monthName = key => { const [y, m] = key.split('-').map(Number); return `${['January','February','March','April','May','June','July','August','September','October','November','December'][m - 1]} ${y}`; };
const plural = (n, w) => `${fmt(n)} ${Math.round(n) === 1 ? w : w.endsWith('y') ? w.slice(0, -1) + 'ies' : w + 's'}`;
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v; // only used with our own static icon strings
    else if (k.startsWith('on')) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}
const icon = name => h('span', { class: 'ic', 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24">${ICONS[name]}</svg>` });

/* ---------------- validation ---------------- */
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s));
const isMi = n => Number.isInteger(n) && n >= 0 && n <= 9999999;
function validRecord(r) {
  if (!r || typeof r !== 'object' || !KINDS.includes(r.kind) || typeof r.id !== 'string') return false;
  if (!isDate(r.date)) return false;
  if (r.mi !== null && !isMi(r.mi)) return false;
  if (['Fuel', 'Service', 'Mileage'].includes(r.kind) && r.mi === null) return false;
  if (typeof r.note !== 'string' || r.note.length > 140) return false;
  if (typeof r.shop !== 'string' || r.shop.length > 60) return false;
  if (!Number.isFinite(r.cost) || r.cost < 0 || r.cost > 999999) return false;
  if (!Number.isFinite(r.gal) || r.gal < 0 || r.gal > 999) return false;
  if (r.kind === 'Fuel' && !(r.gal > 0)) return false;
  if (typeof r.full !== 'boolean') return false;
  if (!Array.isArray(r.items) || r.items.length > 30 || !r.items.every(i => typeof i === 'string' && i.length <= 40)) return false;
  if (r.due !== '' && !isDate(r.due)) return false;
  if (r.kind === 'Reminder' && r.mi === null && !r.due) return false;
  return true;
}
function validPlan(p) {
  return Array.isArray(p) && p.length <= 30 && p.every(i => i && typeof i.id === 'string' && typeof i.label === 'string' && i.label.length <= 40 &&
    (i.mi === null || isMi(i.mi)) && (i.months === null || (Number.isInteger(i.months) && i.months > 0 && i.months <= 240)) && (i.mi || i.months));
}
function cleanProfile(p = {}) {
  const out = { ...DEFAULT_PROFILE };
  for (const k of ['name', 'region', 'plate', 'vin']) if (typeof p[k] === 'string') out[k] = p[k].slice(0, k === 'vin' ? 17 : 30);
  if (PAINTS[p.color]) out.color = p.color;
  if (isDate(p.boughtOn)) out.boughtOn = p.boughtOn;
  if (isMi(p.boughtMi)) out.boughtMi = p.boughtMi;
  return out;
}

/* Convert a v1 record (plain array entry) to the v2 shape, tagging services from their description. */
const TAGS = [[/oil/i, 'oil'], [/rotat/i, 'rotate'], [/cabin/i, 'cabin'], [/engine air|air filter/i, 'engair'], [/brake fluid/i, 'brakefl'], [/wiper/i, 'wipers']];
function migrateV1(row) {
  const r = { id: uid(), kind: row.kind, date: row.date, mi: row.mi, note: row.note || '', shop: '', cost: row.kind === 'Fuel' ? row.cost : 0,
    gal: row.kind === 'Fuel' ? row.gal : 0, full: true, items: [], due: '' };
  if (r.kind === 'Service') r.items = TAGS.filter(([re]) => re.test(r.note)).map(([, id]) => id).filter((v, i, a) => a.indexOf(v) === i);
  return r;
}
function normalize(data) {
  // Accepts a v2 object or a v1 array (backup or legacy storage).
  if (Array.isArray(data)) {
    const rows = data.map(migrateV1);
    if (!rows.every(validRecord)) throw Error('bad');
    return { v: 2, records: rows, profile: { ...DEFAULT_PROFILE }, plan: structuredClone(DEFAULT_PLAN) };
  }
  if (!data || data.v !== 2 || !Array.isArray(data.records)) throw Error('bad');
  const records = data.records.map(r => ({ id: r.id || uid(), kind: r.kind, date: r.date, mi: r.mi ?? null, note: r.note ?? '', shop: r.shop ?? '',
    cost: r.cost ?? 0, gal: r.gal ?? 0, full: r.full ?? true, items: r.items ?? [], due: r.due ?? '', ...(r.done ? { done: true } : {}) }));
  if (!records.every(validRecord)) throw Error('bad');
  const plan = validPlan(data.plan) ? data.plan : structuredClone(DEFAULT_PLAN);
  return { v: 2, records, profile: cleanProfile(data.profile), plan };
}

/* ---------------- state ---------------- */
let state = { v: 2, records: [], profile: { ...DEFAULT_PROFILE }, plan: structuredClone(DEFAULT_PLAN) };
let filter = 'All';
let query = '';
let view = 'chart';
let shown = 20;

function load() {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) { state = normalize(JSON.parse(raw)); return; }
    const legacy = localStorage.getItem(LEGACY);
    if (legacy) {
      state = normalize(JSON.parse(legacy));
      localStorage.setItem(STORE, JSON.stringify(state)); // keep the v1 key untouched as a safety copy
      setTimeout(() => toast(`Upgraded your logbook — ${plural(state.records.length, 'entry')} carried over.`), 600);
    }
  } catch {
    setTimeout(() => toast('Saved records could not be loaded. Restore a backup to recover them.'), 600);
  }
}
function commit(next, message, undo) {
  try {
    localStorage.setItem(STORE, JSON.stringify(next));
  } catch {
    toast('Could not save — browser storage may be full or blocked.');
    return false;
  }
  state = next;
  render();
  if (message) toast(message, undo);
  return true;
}
const withRecords = records => ({ ...state, records });

/* ---------------- derived numbers ---------------- */
function derive() {
  const recs = state.records;
  const p = state.profile;
  const readings = recs.filter(r => r.kind !== 'Reminder' && r.mi !== null).map(r => ({ date: r.date, mi: r.mi }));
  if (p.boughtOn && p.boughtMi !== null) readings.push({ date: p.boughtOn, mi: p.boughtMi });
  readings.sort((a, b) => a.date.localeCompare(b.date) || a.mi - b.mi);
  const odo = readings.length ? Math.max(...readings.map(r => r.mi)) : null;
  const startMi = readings.length ? Math.min(...readings.map(r => r.mi)) : null;

  // Fuel economy — full-tank method: distance between full fills ÷ all gallons added in between.
  const fuel = recs.filter(r => r.kind === 'Fuel').sort((a, b) => a.mi - b.mi || a.date.localeCompare(b.date));
  const mpgPoints = [];
  let anchor = null, gal = 0;
  for (const f of fuel) {
    if (!anchor) { if (f.full) anchor = f; continue; }
    gal += f.gal;
    if (f.full) {
      const dist = f.mi - anchor.mi;
      if (dist > 0 && gal > 0) mpgPoints.push({ id: f.id, date: f.date, mi: f.mi, dist, gal, mpg: dist / gal });
      anchor = f; gal = 0;
    }
  }
  const sum = (arr, fn) => arr.reduce((s, x) => s + fn(x), 0);
  const avgMpg = mpgPoints.length ? sum(mpgPoints, x => x.dist) / sum(mpgPoints, x => x.gal) : null;
  const recent = mpgPoints.slice(-3);
  const recentMpg = recent.length ? sum(recent, x => x.dist) / sum(recent, x => x.gal) : null;

  const spend = { Fuel: 0, Service: 0, Mod: 0 };
  for (const r of recs) if (r.kind in spend) spend[r.kind] += r.cost;
  const driven = odo !== null && startMi !== null ? odo - startMi : 0;
  const cpm = driven > 50 ? (spend.Fuel + spend.Service) / driven : null;

  let pace = null;
  if (readings.length >= 2) {
    const first = readings[0], last = readings.reduce((a, b) => (b.mi >= a.mi ? b : a));
    const days = daysBetween(first.date, last.date);
    if (days >= 14) pace = (last.mi - first.mi) / days * MONTH_DAYS;
  }
  const fuelWithPrice = fuel.filter(f => f.cost > 0);
  const avgPpg = fuelWithPrice.length ? sum(fuelWithPrice, f => f.cost) / sum(fuelWithPrice, f => f.gal) : null;
  const mpgById = Object.fromEntries(mpgPoints.map(p => [p.id, p.mpg]));
  return { odo, startMi, driven, mpgPoints, avgMpg, recentMpg, spend, cpm, pace, avgPpg, mpgById };
}

/* Service schedule status. frac = share of the interval used (≥1 means due). */
function scheduleStatus(d) {
  const now = today();
  const p = state.profile;
  const services = state.records.filter(r => r.kind === 'Service');
  const items = state.plan.map(item => {
    const last = services.filter(s => s.items.includes(item.id)).sort((a, b) => b.mi - a.mi || b.date.localeCompare(a.date))[0];
    const base = last ? { mi: last.mi, date: last.date, from: 'service' } :
      (p.boughtOn || p.boughtMi !== null) ? { mi: p.boughtMi, date: p.boughtOn || null, from: 'purchase' } : null;
    return { ...status(item.mi, item.months, base, d.odo, d.pace, now), item, last, base, custom: false };
  });
  const reminders = state.records.filter(r => r.kind === 'Reminder' && !r.done).map(r => {
    let frac = 0, milesLeft = null, daysLeft = null;
    if (r.mi !== null && d.odo !== null) { milesLeft = r.mi - d.odo; frac = Math.max(frac, milesLeft <= 0 ? 1 : milesLeft < 500 ? .9 : .3); }
    if (r.due) { daysLeft = daysBetween(now, r.due); frac = Math.max(frac, daysLeft <= 0 ? 1 : daysLeft <= 30 ? .9 : .3); }
    return { frac, milesLeft, daysLeft, state: frac >= 1 ? 'bad' : frac >= .85 ? 'warn' : 'good', rec: r, custom: true };
  });
  return { items, reminders };
}
function status(intMi, intMonths, base, odo, pace, now) {
  if (!base) return { state: 'none', frac: 0, milesLeft: null, daysLeft: null };
  let frac = 0, milesLeft = null, daysLeft = null, dueDate = null;
  if (intMi && base.mi !== null && odo !== null) { milesLeft = base.mi + intMi - odo; frac = Math.max(frac, (odo - base.mi) / intMi); }
  if (intMonths && base.date) { dueDate = addMonths(base.date, intMonths); daysLeft = daysBetween(now, dueDate); frac = Math.max(frac, daysBetween(base.date, now) / (intMonths * MONTH_DAYS)); }
  if (milesLeft === null && daysLeft === null) return { state: 'none', frac: 0, milesLeft, daysLeft };
  return { state: frac >= 1 ? 'bad' : frac >= .85 ? 'warn' : 'good', frac, milesLeft, daysLeft, dueDate };
}
function leftText(s) {
  const parts = [];
  if (s.milesLeft !== null) parts.push(s.milesLeft <= 0 ? `${fmt(-s.milesLeft)} mi over` : `${fmt(s.milesLeft)} mi left`);
  if (s.daysLeft !== null) {
    const dl = s.daysLeft;
    parts.push(dl < 0 ? `${plural(-dl, 'day')} late` : dl === 0 ? 'due today' : dl < 60 ? `${plural(dl, 'day')} left` : `${Math.round(dl / MONTH_DAYS)} mo left`);
  }
  return parts.join(' · ');
}
const stateWord = { good: 'OK', warn: 'Soon', bad: 'Due', none: 'No record' };

/* ---------------- render ---------------- */
function render() {
  const d = derive();
  renderHero(d);
  renderGauges(d);
  const sched = scheduleStatus(d);
  renderSchedule(sched);
  renderAlerts(sched);
  renderCharts(d);
  renderLog(d);
  renderVehicle();
}

function renderHero(d) {
  const p = state.profile;
  const paint = PAINTS[p.color] || PAINTS.white;
  const car = document.querySelector('.car');
  car.style.setProperty('--paint', paint.paint);
  car.style.setProperty('--paint-hi', paint.hi);
  car.style.setProperty('--paint-lo', paint.lo);
  $('carName').textContent = p.name || 'Mustang';
  $('carSub').textContent = [paint.label, p.region].filter(Boolean).join(' · ');
  $('vehTitle').textContent = p.name && p.name !== 'Mustang' ? p.name : 'Your fastback';
  animateNumber($('odo'), d.odo, v => (v === null ? '—' : fmt(v)));
}

function renderGauges(d) {
  const set = (id, value, unit, meta) => {
    const el = $(id);
    el.replaceChildren(value);
    if (unit) el.append(h('small', { text: unit }));
    if (meta !== undefined) $(id + 'Meta').textContent = meta;
  };
  if (d.avgMpg) {
    const trend = d.recentMpg && d.mpgPoints.length > 3 ? ` · last 3 tanks ${d.recentMpg.toFixed(1)}` : '';
    set('mpg', d.avgMpg.toFixed(1), 'mpg', `${plural(d.mpgPoints.length, 'tank')} measured${trend}`);
  } else set('mpg', '—', '', 'needs 2 full-tank fill-ups');
  if (d.cpm) set('cpm', money(d.cpm), '/mi', `fuel + service over ${fmt(d.driven)} mi`);
  else set('cpm', '—', '', 'fuel + service per mile');
  if (d.pace) set('pace', fmt(d.pace), 'mi/mo', `≈ ${fmt(d.pace * 12)} miles a year`);
  else set('pace', '—', '', 'needs readings 2+ weeks apart');
  const total = d.spend.Fuel + d.spend.Service + d.spend.Mod;
  set('spent', money(total, 0), '', `${money(d.spend.Fuel, 0)} fuel · ${money(d.spend.Service, 0)} service · ${money(d.spend.Mod, 0)} mods`);
}

function renderAlerts(sched) {
  const box = $('alerts');
  box.replaceChildren();
  const hot = [
    ...sched.items.filter(s => s.state === 'bad' || s.state === 'warn').map(s => ({ s, title: s.item.label, act: () => openEntry('Service', null, { items: [s.item.id] }), btn: 'Log it' })),
    ...sched.reminders.filter(s => s.state !== 'good').map(s => ({ s, title: s.rec.note, act: () => completeReminder(s.rec), btn: 'Mark done' })),
  ].sort((a, b) => b.s.frac - a.s.frac).slice(0, 3);
  for (const a of hot) {
    box.append(h('div', { class: 'alert', 'data-state': a.s.state },
      h('span', { class: 'ico', 'aria-hidden': 'true', text: a.s.state === 'bad' ? '!' : '…' }),
      h('p', {}, h('b', { text: `${a.s.state === 'bad' ? 'Due' : 'Coming up'}: ${a.title}` }), h('span', { text: leftText(a.s) })),
      h('button', { class: 'btn small', type: 'button', text: a.btn, onclick: a.act })));
  }
}

function renderSchedule({ items, reminders }) {
  const box = $('schedule');
  box.replaceChildren();
  for (const s of items) {
    const pct = Math.min(100, Math.round(s.frac * 100));
    let note;
    if (s.state === 'none') note = s.base ? 'Set a purchase date or mileage to start counting.' : 'No record yet — tick it next time you log a service.';
    else note = `${leftText(s)} · last ${s.last ? `${niceDate(s.last.date)} at ${fmt(s.last.mi)} mi` : 'counted from purchase'}`;
    const every = [s.item.mi && (s.item.mi % 1000 ? `${fmt(s.item.mi)} mi` : `${s.item.mi / 1000}k mi`), s.item.months && `${s.item.months} mo`].filter(Boolean).join(' / ');
    box.append(h('article', { class: 'svc', 'data-state': s.state },
      h('header', {}, h('h4', { text: s.item.label }), h('span', { class: 'state', 'data-state': s.state, text: stateWord[s.state] })),
      h('div', { class: 'bar-track', role: 'progressbar', 'aria-label': `${s.item.label}: ${pct}% of interval used`, 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 },
        h('div', { class: 'bar-fill', style: `width:${s.state === 'none' ? 0 : Math.max(3, pct)}%` })),
      h('p', { text: note }),
      h('div', { class: 'row2' }, h('span', { class: 'label', style: 'color:var(--text-3)', text: `Every ${every}` }),
        h('button', { class: 'linkish', type: 'button', text: 'Mark done', onclick: () => openEntry('Service', null, { items: [s.item.id] }) }))));
  }
  for (const s of reminders.sort((a, b) => b.frac - a.frac)) {
    const r = s.rec;
    const when = [r.mi !== null && `at ${fmt(r.mi)} mi`, r.due && `by ${niceDate(r.due)}`].filter(Boolean).join(' or ');
    box.append(h('article', { class: 'svc custom', 'data-state': s.state },
      h('header', {}, h('h4', { text: r.note }), h('span', { class: 'state', 'data-state': s.state, text: stateWord[s.state] })),
      h('p', { text: `Due ${when}${leftText(s) ? ' · ' + leftText(s) : ''}` }),
      h('div', { class: 'row2' }, h('span', { class: 'label', style: 'color:var(--text-3)', text: 'Reminder' }),
        h('span', { class: 'tools' },
          h('button', { class: 'linkish', type: 'button', text: 'Edit', onclick: () => openEntry('Reminder', r) }),
          h('button', { class: 'linkish', type: 'button', text: 'Done', onclick: () => completeReminder(r) })))));
  }
  // Hero ring follows the oil interval (or the first plan item).
  const ring = items.find(s => s.item.id === 'oil') || items[0];
  const fill = $('ringFill');
  if (ring && ring.state !== 'none') {
    const life = Math.max(0, Math.round((1 - ring.frac) * 100));
    fill.setAttribute('stroke-dasharray', `${Math.max(life, 0.01)} 100`);
    $('nextRing').dataset.state = ring.state;
    $('ringLabel').textContent = ring.item.id === 'oil' ? 'Oil life' : ring.item.label;
    $('ringValue').textContent = `${life}%`;
    $('ringSub').textContent = ring.milesLeft !== null ? (ring.milesLeft > 0 ? `${fmt(ring.milesLeft)} mi left` : 'change now') : leftText(ring);
    $('nextRing').setAttribute('aria-label', `${ring.item.label}: ${life}% of interval remaining, ${leftText(ring)}`);
  } else {
    fill.setAttribute('stroke-dasharray', '0 100');
    delete $('nextRing').dataset.state;
    $('ringLabel').textContent = 'Oil life';
    $('ringValue').textContent = '—';
    $('ringSub').textContent = 'log an oil change';
  }
}

/* ---------------- charts ---------------- */
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, parent) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  if (parent) parent.append(el);
  return el;
}
function ticks(min, max, count = 4) {
  const span = max - min || 1;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(st => st >= step0);
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(6));
  return out;
}
const tip = () => $('tip');
function showTip(evt, title, rows) {
  const t = tip();
  t.replaceChildren(h('div', { class: 't', text: title }), ...rows.map(r =>
    h('div', { class: 'r' }, h('span', {}, r.color ? h('i', { style: `background:${r.color}` }) : null, r.name), h('b', { text: r.value }))));
  t.hidden = false;
  let x, y;
  if (evt.clientX !== undefined && evt.type.startsWith('pointer')) { x = evt.clientX; y = evt.clientY; }
  else { const b = evt.target.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top; }
  const w = t.offsetWidth, hh = t.offsetHeight;
  t.style.left = Math.min(window.innerWidth - w - 8, Math.max(8, x + 14)) + 'px';
  t.style.top = Math.max(8, (y + hh + 20 > window.innerHeight ? y - hh - 14 : y + 14)) + 'px';
}
const hideTip = () => { tip().hidden = true; };

function renderCharts(d) {
  const mpgBox = $('mpgChart'), spendBox = $('spendChart');
  mpgBox.replaceChildren(); spendBox.replaceChildren();
  const months = spendByMonth();
  const anySpend = months.some(m => m.total > 0);
  const legend = $('spendLegend');
  legend.replaceChildren(...[['Fuel', 'var(--s-fuel)'], ['Service', 'var(--s-service)'], ['Mods', 'var(--s-mod)']].map(([n, c]) =>
    h('span', {}, h('i', { style: `background:${c}` }), n)));
  legend.hidden = !anySpend || view === 'table';

  if (view === 'table') {
    mpgBox.append(d.mpgPoints.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Date' }), h('th', { text: 'Odometer' }), h('th', { text: 'Miles' }), h('th', { text: 'Gallons' }), h('th', { text: 'MPG' }))),
      h('tbody', {}, [...d.mpgPoints].reverse().map(p => h('tr', {}, h('td', { text: niceDate(p.date) }), h('td', { text: fmt(p.mi) }), h('td', { text: fmt(p.dist) }), h('td', { text: p.gal.toFixed(2) }), h('td', { text: p.mpg.toFixed(1) })))))) : emptyChart('No full-tank pairs yet.'));
    spendBox.append(anySpend ? h('div', { class: 'table-wrap' }, h('table', { class: 'data' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Month' }), h('th', { text: 'Fuel' }), h('th', { text: 'Service' }), h('th', { text: 'Mods' }), h('th', { text: 'Total' }))),
      h('tbody', {}, [...months].reverse().map(m => h('tr', {}, h('td', { text: monthName(m.key) }), h('td', { text: money(m.Fuel, 0) }), h('td', { text: money(m.Service, 0) }), h('td', { text: money(m.Mod, 0) }), h('td', { text: money(m.total, 0) })))))) : emptyChart('No spending logged in the last 12 months.'));
    return;
  }
  if (d.mpgPoints.length >= 2) mpgChart(mpgBox, d); else mpgBox.append(emptyChart('Log two fill-ups with “Filled to full” ticked to see fuel economy here.'));
  if (anySpend) spendChart(spendBox, months); else spendBox.append(emptyChart('Fuel, service and mod costs from the last 12 months show up here.'));
}
const emptyChart = msg => h('div', { class: 'empty', text: msg });

function mpgChart(box, d) {
  const pts = d.mpgPoints.slice(-24);
  const W = Math.max(280, box.clientWidth), H = 230, m = { l: 34, r: 56, t: 14, b: 26 };
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Fuel economy over the last ${pts.length} measured tanks; average ${d.avgMpg.toFixed(1)} mpg` }, box);
  const vals = pts.map(p => p.mpg);
  const yt = ticks(Math.min(...vals) - 1, Math.max(...vals) + 1, 4);
  const y0 = yt[0], y1 = yt.at(-1);
  const t0 = parseDate(pts[0].date).getTime(), t1 = parseDate(pts.at(-1).date).getTime();
  const byTime = t1 - t0 > DAY * 2;
  const X = (p, i) => m.l + (W - m.l - m.r) * (byTime ? (parseDate(p.date).getTime() - t0) / (t1 - t0) : i / (pts.length - 1));
  const Y = v => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
  const grid = s('g', { class: 'grid' }, svg), axis = s('g', { class: 'axis' }, svg);
  for (const v of yt) {
    s('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, grid);
    s('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, axis).textContent = v;
  }
  // x labels: first, middle, last
  const idx = [...new Set([0, Math.floor((pts.length - 1) / 2), pts.length - 1])];
  for (const i of idx) {
    const dd = parseDate(pts[i].date);
    s('text', { x: X(pts[i], i), y: H - 6, 'text-anchor': i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle' }, axis).textContent = `${MONTHS[dd.getMonth()]} ’${String(dd.getFullYear()).slice(2)}`;
  }
  const coords = pts.map((p, i) => [X(p, i), Y(p.mpg)]);
  const line = coords.map((c, i) => `${i ? 'L' : 'M'}${c[0].toFixed(1)} ${c[1].toFixed(1)}`).join('');
  s('path', { class: 'area', d: `${line}L${coords.at(-1)[0]} ${H - m.b}L${coords[0][0]} ${H - m.b}Z` }, svg);
  const avgY = Y(d.avgMpg);
  s('line', { class: 'avg', x1: m.l, x2: W - m.r, y1: avgY, y2: avgY }, svg);
  s('text', { class: 'axis', x: W - m.r + 6, y: avgY + 4, style: 'fill:var(--text-3);font-size:11px' }, svg).textContent = `avg ${d.avgMpg.toFixed(1)}`;
  const path = s('path', { class: 'line', d: line }, svg);
  const len = path.getTotalLength?.() || 0;
  if (len && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
    path.getBoundingClientRect();
    path.style.transition = 'stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)'; path.style.strokeDashoffset = 0;
  }
  // last point + direct label
  const last = coords.at(-1);
  if (Math.abs(last[1] - avgY) > 14) s('text', { class: 'lbl', x: last[0] + 8, y: last[1] + 4 }, svg).textContent = pts.at(-1).mpg.toFixed(1);
  const cross = s('line', { class: 'cross', y1: m.t, y2: H - m.b, visibility: 'hidden' }, svg);
  const dot = s('circle', { class: 'pt', r: 5, visibility: 'hidden' }, svg);
  s('circle', { class: 'pt', cx: last[0], cy: last[1], r: 4.5 }, svg);
  const rows = p => [{ name: 'MPG', value: p.mpg.toFixed(1), color: 'var(--s-fuel)' }, { name: 'Miles', value: fmt(p.dist) }, { name: 'Gallons', value: p.gal.toFixed(2) }];
  const focusPoint = (i, evt) => {
    const [cx, cy] = coords[i];
    cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('visibility', 'visible');
    showTip(evt, `${niceDate(pts[i].date)} · ${fmt(pts[i].mi)} mi`, rows(pts[i]));
  };
  const clear = () => { cross.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); hideTip(); };
  const hit = s('rect', { class: 'hit', x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, tabindex: 0, 'aria-label': 'Fuel economy chart. Use arrow keys to step through tanks.' }, svg);
  let kb = pts.length - 1;
  hit.addEventListener('pointermove', e => {
    const bx = svg.getBoundingClientRect(); const x = (e.clientX - bx.left) * (W / bx.width);
    let best = 0; coords.forEach((c, i) => { if (Math.abs(c[0] - x) < Math.abs(coords[best][0] - x)) best = i; });
    kb = best; focusPoint(best, e);
  });
  hit.addEventListener('pointerleave', clear);
  hit.addEventListener('blur', clear);
  hit.addEventListener('focus', e => focusPoint(kb, e));
  hit.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); kb = Math.max(0, Math.min(pts.length - 1, kb + (e.key === 'ArrowRight' ? 1 : -1))); focusPoint(kb, e); }
  });
}

function spendByMonth() {
  const now = new Date();
  const out = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, Fuel: 0, Service: 0, Mod: 0, total: 0 });
  }
  const map = Object.fromEntries(out.map(m => [m.key, m]));
  for (const r of state.records) {
    const m = map[r.date.slice(0, 7)];
    if (m && r.kind in { Fuel: 1, Service: 1, Mod: 1 }) { m[r.kind] += r.cost; m.total += r.cost; }
  }
  return out;
}
function spendChart(box, months) {
  const W = Math.max(280, box.clientWidth), H = 230, m = { l: 44, r: 6, t: 18, b: 26 };
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Monthly spend for the last 12 months, stacked by fuel, service and mods' }, box);
  const max = Math.max(...months.map(x => x.total));
  const yt = ticks(0, max, 4);
  const top = yt.at(-1);
  const Y = v => m.t + (H - m.t - m.b) * (1 - v / top);
  const grid = s('g', { class: 'grid' }, svg), axis = s('g', { class: 'axis' }, svg);
  for (const v of yt) {
    s('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, grid);
    s('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, axis).textContent = v >= 1000 ? `$${(v / 1000).toFixed(v % 1000 ? 1 : 0)}k` : `$${v}`;
  }
  const band = (W - m.l - m.r) / months.length;
  const bw = Math.min(30, band * 0.62);
  const series = [['Fuel', 'var(--s-fuel)'], ['Service', 'var(--s-service)'], ['Mod', 'var(--s-mod)']];
  const maxIdx = months.findIndex(x => x.total === max);
  months.forEach((mo, i) => {
    const cx = m.l + band * i + band / 2;
    const g = s('g', { class: 'col', tabindex: 0, 'aria-label': `${monthName(mo.key)}: ${money(mo.total, 0)} total` }, svg);
    let yBase = H - m.b;
    const visible = series.filter(([k]) => mo[k] > 0);
    visible.forEach(([k, c], j) => {
      const hgt = Math.max(1.5, (H - m.t - m.b) * mo[k] / top);
      const yTop = yBase - hgt;
      const isTop = j === visible.length - 1;
      const r = isTop ? Math.min(4, hgt, bw / 2) : 0;
      const x0 = cx - bw / 2, x1 = cx + bw / 2;
      // rounded data-end on the top segment only; 2px surface gap between stacked segments
      const dPath = `M${x0} ${yBase}V${yTop + r}${r ? `Q${x0} ${yTop} ${x0 + r} ${yTop}H${x1 - r}Q${x1} ${yTop} ${x1} ${yTop + r}` : `H${x1}`}V${yBase}Z`;
      s('path', { d: dPath, fill: c, class: 'seg-fill' }, g);
      yBase = yTop - (isTop ? 0 : 2);
    });
    const d = new Date(+mo.key.slice(0, 4), +mo.key.slice(5) - 1, 1);
    if (months.length <= 6 || i % 2 === (months.length - 1) % 2) s('text', { x: cx, y: H - 6, 'text-anchor': 'middle' }, axis).textContent = MONTHS[d.getMonth()];
    if (i === maxIdx && max > 0) s('text', { class: 'lbl', x: cx, y: Y(mo.total) - 6, 'text-anchor': 'middle' }, svg).textContent = money(mo.total, 0);
    const hit = s('rect', { class: 'hit', x: cx - band / 2, y: m.t, width: band, height: H - m.t - m.b, rx: 6 }, g);
    const rows = [{ name: 'Fuel', value: money(mo.Fuel, 0), color: 'var(--s-fuel)' }, { name: 'Service', value: money(mo.Service, 0), color: 'var(--s-service)' }, { name: 'Mods', value: money(mo.Mod, 0), color: 'var(--s-mod)' }, { name: 'Total', value: money(mo.total, 0) }];
    const show = e => showTip(e, monthName(mo.key), rows);
    hit.addEventListener('pointermove', show);
    hit.addEventListener('pointerleave', hideTip);
    g.addEventListener('focus', show);
    g.addEventListener('blur', hideTip);
  });
}

/* ---------------- logbook ---------------- */
function renderLog(d) {
  const counts = { All: state.records.length };
  for (const k of KINDS) counts[k] = state.records.filter(r => r.kind === k).length;
  const chips = $('chips');
  chips.replaceChildren(...['All', ...KINDS].filter(k => k === 'All' || counts[k]).map(k =>
    h('button', { class: 'chip', type: 'button', 'aria-pressed': String(filter === k), onclick: () => { filter = k; shown = 20; renderLog(derive()); } },
      k === 'All' ? 'All' : KIND_LABEL[k] + (k === 'Mileage' ? '' : 's'), h('em', { text: counts[k] }))));
  if (filter !== 'All' && !counts[filter]) filter = 'All';

  const list = $('records');
  list.replaceChildren();
  if (!state.records.length) {
    list.append(h('div', { class: 'empty-state' },
      h('strong', { text: 'Your logbook is empty' }),
      h('p', { text: 'Start with your current odometer reading, your last fill-up, or load sample data to look around.' }),
      h('div', { class: 'tools' },
        h('button', { class: 'btn small primary', type: 'button', text: 'Add odometer reading', onclick: () => openEntry('Mileage') }),
        h('button', { class: 'btn small', type: 'button', text: 'Load sample data', onclick: loadDemo }))));
    return;
  }
  const q = query.trim().toLowerCase();
  const rows = state.records
    .filter(r => filter === 'All' || r.kind === filter)
    .filter(r => !q || [r.note, r.shop, KIND_LABEL[r.kind], r.date, ...r.items.map(planLabel)].join(' ').toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.mi ?? 0) - (a.mi ?? 0));
  if (!rows.length) { list.append(h('p', { class: 'muted', style: 'padding:24px 2px', text: 'No entries match.' })); return; }
  let month = null;
  const totals = {};
  for (const r of rows) totals[r.date.slice(0, 7)] = (totals[r.date.slice(0, 7)] || 0) + r.cost;
  for (const r of rows.slice(0, shown)) {
    const key = r.date.slice(0, 7);
    if (key !== month) {
      month = key;
      list.append(h('div', { class: 'month label' }, h('span', { text: monthName(key) }), h('span', { text: totals[key] ? money(totals[key], 0) : '' })));
    }
    list.append(entryRow(r, d));
  }
  if (rows.length > shown) list.append(h('div', { class: 'more' }, h('button', { class: 'btn small', type: 'button', text: `Show ${Math.min(20, rows.length - shown)} more · ${rows.length - shown} older`, onclick: () => { shown += 20; renderLog(derive()); } })));
}
const planLabel = id => state.plan.find(p => p.id === id)?.label || id;
function entryRow(r, d) {
  let title, detail = [], amt = null, sub = null;
  const mi = r.mi !== null ? `${fmt(r.mi)} mi` : null;
  switch (r.kind) {
    case 'Fuel':
      title = `Fill-up${r.shop ? ' · ' + r.shop : ''}`;
      detail = [niceDate(r.date), mi, `${r.gal.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')} gal`, !r.full && 'partial'];
      amt = money(r.cost); sub = r.gal ? `${money(r.cost / r.gal, 3)}/gal` : null; break;
    case 'Service':
      title = r.note || r.items.map(planLabel).join(', ') || 'Service';
      detail = [niceDate(r.date), mi, r.shop, r.items.length && r.note ? r.items.map(planLabel).join(', ') : null];
      amt = r.cost ? money(r.cost) : null; break;
    case 'Mod':
      title = r.note; detail = [niceDate(r.date), mi, r.shop]; amt = r.cost ? money(r.cost) : null; break;
    case 'Mileage':
      title = `Odometer · ${mi}`; detail = [niceDate(r.date)]; break;
    case 'Reminder':
      title = r.note + (r.done ? ' (done)' : '');
      detail = ['Reminder', r.mi !== null && `due at ${fmt(r.mi)} mi`, r.due && `due ${niceDate(r.due)}`]; break;
  }
  const what = h('div', { class: 'what' }, h('strong', { text: title }), h('span', { text: detail.filter(Boolean).join(' · ') }));
  if (d.mpgById[r.id]) what.querySelector('strong').append(h('span', { class: 'pill mpg', text: `${d.mpgById[r.id].toFixed(1)} mpg` }));
  return h('div', { class: 'entry', 'data-kind': r.kind },
    icon(r.kind), what,
    h('div', { class: 'amt' }, amt ? amt : '', sub ? h('small', { text: sub }) : null),
    h('div', { class: 'acts' },
      h('button', { type: 'button', 'aria-label': `Edit ${title}`, title: 'Edit', html: `<svg viewBox="0 0 24 24">${ICONS.edit}</svg>`, onclick: () => openEntry(r.kind, r) }),
      h('button', { type: 'button', 'aria-label': `Delete ${title}`, title: 'Delete', html: `<svg viewBox="0 0 24 24">${ICONS.del}</svg>`, onclick: () => removeRecord(r) })));
}
function removeRecord(r) {
  const before = state;
  commit(withRecords(state.records.filter(x => x !== r)), `Deleted ${KIND_LABEL[r.kind].toLowerCase()}.`, () => commit(before, 'Restored.'));
}
function completeReminder(r) {
  const before = state;
  commit(withRecords(state.records.filter(x => x !== r)), `Done: ${r.note}`, () => commit(before, 'Restored.'));
}

/* ---------------- vehicle ---------------- */
function renderVehicle() {
  const p = state.profile;
  const paint = PAINTS[p.color] || PAINTS.white;
  const dl = $('profileList');
  const row = (k, v, cls) => h('div', {}, h('dt', { text: k }), h('dd', { class: cls }, v));
  let owned = 'Not set';
  if (p.boughtOn) {
    const days = daysBetween(p.boughtOn, today());
    const mo = Math.max(0, Math.floor(days / MONTH_DAYS));
    owned = `${niceDate(p.boughtOn)} · ${mo >= 12 ? `${Math.floor(mo / 12)} yr ${mo % 12} mo` : plural(mo, 'month')}`;
  }
  const vin = p.vin ? h('span', {}, h('span', { class: 'vin', text: '•••••••••••' + p.vin.slice(-6) }), ' ',
    h('button', { class: 'linkish', type: 'button', text: 'show', onclick: e => { e.target.previousSibling.previousSibling.textContent = p.vin; e.target.remove(); } })) : 'Not set';
  dl.replaceChildren(
    row('Paint', [h('span', { class: 'swatch-dot', style: `background:${paint.paint}` }), paint.label]),
    row('Region', p.region || 'Not set', p.region ? '' : 'dim'),
    row('Owned since', owned, p.boughtOn ? '' : 'dim'),
    row('Mileage at purchase', p.boughtMi !== null ? `${fmt(p.boughtMi)} mi` : 'Not set', p.boughtMi !== null ? '' : 'dim'),
    row('Plate', p.plate || 'Not set', p.plate ? 'mono' : 'dim'),
    row('VIN', vin, p.vin ? 'mono' : 'dim'));

  const mods = state.records.filter(r => r.kind === 'Mod').sort((a, b) => a.date.localeCompare(b.date));
  const box = $('mods');
  box.replaceChildren();
  if (!mods.length) {
    box.append(h('p', { class: 'muted', text: 'No mods yet. Track parts, tint, wheels, tunes — anything you add to the car.' }),
      h('button', { class: 'btn small', type: 'button', text: '+ Add a mod', onclick: () => openEntry('Mod') }));
    return;
  }
  for (const r of mods) box.append(h('div', { class: 'mod' }, h('div', {}, h('div', { text: r.note }), h('span', { text: niceDate(r.date) + (r.shop ? ' · ' + r.shop : '') })), h('b', { text: r.cost ? money(r.cost, 0) : '—' })));
  box.append(h('div', { class: 'mod-total' }, h('span', { text: `${plural(mods.length, 'mod')}` }), h('span', { text: money(mods.reduce((t, r) => t + r.cost, 0), 0) })));
}

/* ---------------- entry dialog ---------------- */
const dlg = $('entryDialog');
const form = $('entry');
let editing = null, kind = null;
const HEADINGS = { Fuel: 'Log a fill-up', Service: 'Log service', Mod: 'Add a mod', Mileage: 'Update odometer', Reminder: 'Set a reminder' };
function show(sel, on) { form.querySelectorAll(sel).forEach(el => { el.hidden = !on; el.querySelectorAll('input').forEach(i => (i.disabled = !on)); }); }
function openEntry(type, existing = null, preset = {}) {
  editing = existing; kind = type;
  form.reset();
  $('formErr').textContent = '';
  const f = form.elements;
  f.date.value = today();
  $('kindBadge').textContent = KIND_LABEL[type];
  $('heading').textContent = existing ? `Edit ${KIND_LABEL[type].toLowerCase()}` : HEADINGS[type];
  show('.f-fuel', type === 'Fuel');
  show('.f-cost', ['Fuel', 'Service', 'Mod'].includes(type));
  show('.f-due', type === 'Reminder');
  show('.f-note', ['Service', 'Mod', 'Reminder'].includes(type));
  show('.f-shop', ['Fuel', 'Service', 'Mod'].includes(type));
  show('.f-items', type === 'Service');
  f.date.closest('label').hidden = type === 'Reminder';
  f.date.disabled = type === 'Reminder';
  $('mileLabel').textContent = type === 'Reminder' ? 'Due at (mi)' : type === 'Mod' ? 'Odometer (mi, optional)' : 'Odometer (mi)';
  $('costLabel').textContent = type === 'Fuel' ? 'Total paid ($)' : 'Cost ($)';
  $('noteLabel').textContent = { Service: 'Description', Mod: 'Part or mod', Reminder: 'Reminder' }[type] || 'Description';
  f.note.placeholder = { Service: 'e.g. Oil change + rotation', Mod: 'e.g. Window tint 35%', Reminder: 'e.g. Renew registration' }[type] || '';
  f.shop.placeholder = type === 'Fuel' ? 'e.g. Sheetz on Main St' : 'e.g. Dealer, DIY';
  // service item checkboxes
  const boxes = $('itemBoxes');
  boxes.replaceChildren(...state.plan.map(p => h('label', {}, h('input', { type: 'checkbox', name: 'items', value: p.id }), p.label)));
  // shop suggestions
  $('shops').replaceChildren(...[...new Set(state.records.map(r => r.shop).filter(Boolean))].slice(0, 30).map(v => h('option', { value: v })));
  // mileage placeholder = current odometer
  const odo = derive().odo;
  f.mi.placeholder = odo !== null && type !== 'Reminder' ? `last: ${fmt(odo)}` : '';
  if (existing) {
    f.date.value = existing.date;
    f.mi.value = existing.mi ?? '';
    f.note.value = existing.note;
    f.shop.value = existing.shop;
    f.cost.value = existing.cost || (type === 'Fuel' ? existing.cost : '');
    f.gal.value = existing.gal || '';
    f.full.checked = existing.full;
    f.due.value = existing.due;
    for (const cb of boxes.querySelectorAll('input')) cb.checked = existing.items.includes(cb.value);
  } else {
    for (const cb of boxes.querySelectorAll('input')) cb.checked = (preset.items || []).includes(cb.value);
  }
  updatePpg();
  dlg.showModal();
  (type === 'Reminder' ? f.note : f.mi).focus();
}
function updatePpg() {
  const f = form.elements;
  const g = parseFloat(f.gal.value), c = parseFloat(f.cost.value);
  $('ppg').textContent = g > 0 && c > 0 ? `${money(c / g, 3)} per gallon` : '';
}
form.addEventListener('input', e => { if (e.target.name === 'gal' || e.target.name === 'cost') updatePpg(); $('formErr').textContent = ''; });
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

form.onsubmit = e => {
  e.preventDefault();
  const f = form.elements;
  const err = msg => { $('formErr').textContent = msg; return false; };
  const num = v => (v === '' ? null : Number(v));
  const items = [...form.querySelectorAll('input[name=items]:checked')].map(i => i.value);
  const row = {
    id: editing?.id || uid(), kind,
    date: kind === 'Reminder' ? (editing?.date || today()) : f.date.value,
    mi: num(f.mi.value), note: f.note.value.trim(), shop: kind === 'Mileage' || kind === 'Reminder' ? '' : f.shop.value.trim(),
    cost: ['Fuel', 'Service', 'Mod'].includes(kind) ? (num(f.cost.value) ?? 0) : 0,
    gal: kind === 'Fuel' ? (num(f.gal.value) ?? 0) : 0,
    full: kind === 'Fuel' ? f.full.checked : true,
    items: kind === 'Service' ? items : [],
    due: kind === 'Reminder' ? f.due.value : '',
  };
  if (kind === 'Service' && !row.note && items.length) row.note = items.map(planLabel).join(' + ');
  if (!isDate(row.date)) return err('Pick a date.');
  if (row.date > today() && kind !== 'Reminder') return err('That date is in the future.');
  if (row.mi !== null && !isMi(row.mi)) return err('Odometer should be a whole number of miles.');
  if (['Fuel', 'Service', 'Mileage'].includes(kind) && row.mi === null) return err('Enter the odometer reading.');
  if (kind === 'Fuel' && !(row.gal > 0)) return err('Enter how many gallons you pumped.');
  if (kind === 'Fuel' && !f.cost.value) return err('Enter the total you paid.');
  if (['Service', 'Mod', 'Reminder'].includes(kind) && !row.note) return err(kind === 'Service' ? 'Describe the service or tick what was done.' : 'Add a short description.');
  if (kind === 'Reminder' && row.mi === null && !row.due) return err('Set a due mileage, a due date, or both.');
  if (row.mi !== null && kind !== 'Reminder') {
    const others = state.records.filter(r => r.id !== row.id && r.kind !== 'Reminder' && r.mi !== null);
    const clash = others.find(r => (r.date < row.date && r.mi > row.mi) || (r.date > row.date && r.mi < row.mi));
    if (clash) return err(`That odometer doesn't fit: ${niceDate(clash.date)} shows ${fmt(clash.mi)} mi.`);
  }
  if (!validRecord(row)) return err('Something in this entry is out of range.');
  const next = editing ? state.records.map(r => (r === editing ? row : r)) : [...state.records, row];
  let msg = editing ? 'Entry updated.' : { Fuel: 'Fill-up logged.', Service: 'Service logged.', Mod: 'Mod added to the build sheet.', Mileage: 'Odometer updated.', Reminder: 'Reminder set.' }[kind];
  if (commit(withRecords(next))) {
    if (kind === 'Fuel' && !editing) { const mpg = derive().mpgById[row.id]; if (mpg) msg = `Fill-up logged — ${mpg.toFixed(1)} mpg this tank.`; }
    toast(msg);
    dlg.close();
  }
};

/* ---------------- profile dialog ---------------- */
const pDlg = $('profileDialog'), pForm = $('profileForm');
$('editProfile').onclick = () => {
  const p = state.profile, f = pForm.elements;
  $('swatches').replaceChildren(...Object.entries(PAINTS).map(([k, v]) =>
    h('label', { title: v.label }, h('input', { type: 'radio', name: 'color', value: k, 'aria-label': v.label, checked: p.color === k }),
      h('span', { style: `background:linear-gradient(160deg, ${v.hi}, ${v.paint} 55%, ${v.lo})` }))));
  f.name.value = p.name; f.region.value = p.region; f.plate.value = p.plate; f.vin.value = p.vin;
  f.boughtOn.value = p.boughtOn; f.boughtMi.value = p.boughtMi ?? '';
  pDlg.showModal();
};
pForm.addEventListener('change', e => { if (e.target.name === 'color') { const v = PAINTS[e.target.value]; const car = document.querySelector('.car'); car.style.setProperty('--paint', v.paint); car.style.setProperty('--paint-hi', v.hi); car.style.setProperty('--paint-lo', v.lo); } });
pDlg.addEventListener('close', () => renderHero(derive()));
pForm.onsubmit = e => {
  e.preventDefault();
  const f = pForm.elements;
  const vin = f.vin.value.trim().toUpperCase();
  if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) { f.vin.setCustomValidity('A VIN is 17 letters and numbers (no I, O or Q).'); f.vin.reportValidity(); f.vin.setCustomValidity(''); return; }
  const profile = cleanProfile({ name: f.name.value.trim() || 'Mustang', color: f.color.value, region: f.region.value.trim(), plate: f.plate.value.trim().toUpperCase(), vin,
    boughtOn: f.boughtOn.value, boughtMi: f.boughtMi.value === '' ? null : Number(f.boughtMi.value) });
  if (commit({ ...state, profile }, 'Profile saved.')) pDlg.close();
};

/* ---------------- plan dialog ---------------- */
const planDlg = $('planDialog'), planForm = $('planForm');
function planRow(item) {
  return h('div', { class: 'plan-row', 'data-id': item.id },
    h('label', {}, 'Item', h('input', { name: 'label', value: item.label, maxlength: 40, required: true })),
    h('label', {}, 'Every (mi)', h('input', { name: 'mi', type: 'number', min: 1, max: 9999999, step: 1, value: item.mi ?? '' })),
    h('label', {}, 'or (months)', h('input', { name: 'months', type: 'number', min: 1, max: 240, step: 1, value: item.months ?? '' })),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remove ${item.label}`, text: '✕', onclick: e => e.currentTarget.closest('.plan-row').remove() }));
}
$('editPlan').onclick = () => { $('planRows').replaceChildren(...state.plan.map(planRow)); planDlg.showModal(); };
$('addPlanItem').onclick = () => { const r = planRow({ id: 'c' + uid(), label: '', mi: null, months: null }); $('planRows').append(r); r.querySelector('input').focus(); };
$('resetPlan').onclick = () => $('planRows').replaceChildren(...DEFAULT_PLAN.map(planRow));
planForm.onsubmit = e => {
  e.preventDefault();
  const plan = [...$('planRows').children].map(r => {
    const g = n => r.querySelector(`[name=${n}]`).value;
    return { id: r.dataset.id, label: g('label').trim(), mi: g('mi') ? Math.round(+g('mi')) : null, months: g('months') ? Math.round(+g('months')) : null };
  }).filter(i => i.label);
  if (!validPlan(plan)) { toast('Each item needs a name and a mileage or month interval.'); return; }
  if (commit({ ...state, plan }, 'Intervals saved.')) planDlg.close();
};

/* ---------------- backup / restore / demo ---------------- */
function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('backup').onclick = () => download(`fastback-file-${today()}.json`, 'application/json', JSON.stringify(state, null, 2));
$('csv').onclick = () => {
  const esc = v => { const t = String(v ?? ''); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const rows = [['type', 'date', 'odometer_mi', 'gallons', 'cost_usd', 'full_tank', 'description', 'shop', 'service_items', 'due_date']];
  for (const r of [...state.records].sort((a, b) => a.date.localeCompare(b.date)))
    rows.push([KIND_LABEL[r.kind], r.date, r.mi ?? '', r.gal || '', r.cost || '', r.kind === 'Fuel' ? (r.full ? 'yes' : 'no') : '', r.note, r.shop, r.items.map(planLabel).join('; '), r.due]);
  download(`fastback-file-${today()}.csv`, 'text/csv', rows.map(r => r.map(esc).join(',')).join('\n'));
};
$('restore').onclick = () => $('file').click();
$('file').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = normalize(JSON.parse(await file.text()));
    if (confirm(`Replace this logbook with ${plural(data.records.length, 'backed-up entry')}?`)) {
      const before = state;
      commit(data, 'Backup restored.', () => commit(before, 'Restore undone.'));
    }
  } catch { toast('That file is not a Fastback File backup.'); }
};
$('wipe').onclick = () => {
  if (!state.records.length) { toast('Nothing to erase.'); return; }
  if (!confirm('Erase every logbook entry on this device? Export a backup first if you might want them back.')) return;
  const before = state;
  commit(withRecords([]), 'Logbook erased.', () => commit(before, 'Restored.'));
};
$('demo').onclick = loadDemo;
function loadDemo() {
  if (state.records.length && !confirm('Replace your current entries with sample data? (Your profile and intervals are kept.)')) return;
  const before = state;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = new Date(); start.setMonth(start.getMonth() - 14);
  let date = new Date(start), mi = 1240;
  const recs = [{ id: uid(), kind: 'Mileage', date: isoDate(date), mi, note: '', shop: '', cost: 0, gal: 0, full: true, items: [], due: '' }];
  const stations = ['Sheetz', 'QuikTrip', 'Costco', 'Shell'];
  let sinceOil = 0, n = 0;
  const end = new Date(); end.setDate(end.getDate() - 2);
  while (true) {
    date = new Date(date.getTime() + (8 + Math.floor(rnd() * 7)) * DAY);
    if (date > end) break;
    const trip = Math.round(230 + rnd() * 110);
    const summer = [5, 6, 7].includes(date.getMonth());
    const mpg = 25.5 + rnd() * 3.2 + (summer ? 1 : 0) - (date.getMonth() < 2 ? 1.4 : 0);
    const gal = +(trip / mpg).toFixed(3);
    const ppg = 2.89 + rnd() * 0.42 + (summer ? 0.18 : 0);
    mi += trip; sinceOil += trip; n++;
    recs.push({ id: uid(), kind: 'Fuel', date: isoDate(date), mi, note: '', shop: stations[Math.floor(rnd() * stations.length)], cost: +(gal * ppg).toFixed(2), gal, full: n % 7 !== 3, items: [], due: '' });
    if (sinceOil > 6800) {
      const extra = n % 2 === 0 ? ['cabin'] : [];
      recs.push({ id: uid(), kind: 'Service', date: isoDate(date), mi: mi + 12, note: 'Synthetic oil change + rotation', shop: 'Dealer', cost: extra.length ? 139.9 : 94.5, gal: 0, full: true, items: ['oil', 'rotate', ...extra], due: '' });
      sinceOil = 0;
    }
  }
  const at = k => isoDate(new Date(start.getTime() + k * DAY));
  recs.push(
    { id: uid(), kind: 'Mod', date: at(20), mi: null, note: 'Ceramic window tint (35%)', shop: 'Tint shop', cost: 329, gal: 0, full: true, items: [], due: '' },
    { id: uid(), kind: 'Mod', date: at(75), mi: null, note: 'All-weather floor liners', shop: 'Online', cost: 149.99, gal: 0, full: true, items: [], due: '' },
    { id: uid(), kind: 'Mod', date: at(210), mi: null, note: 'Cat-back exhaust', shop: 'Local performance shop', cost: 1185, gal: 0, full: true, items: [], due: '' },
    { id: uid(), kind: 'Service', date: at(300), mi: null, note: 'Wiper blades', shop: 'DIY', cost: 42.5, gal: 0, full: true, items: ['wipers'], due: '' },
    { id: uid(), kind: 'Reminder', date: today(), mi: null, note: 'Renew registration', shop: '', cost: 0, gal: 0, full: true, items: [], due: addMonths(today(), 1).slice(0, 8) + '01' },
  );
  // give the wiper service a plausible odometer
  const w = recs.find(r => r.note === 'Wiper blades');
  w.mi = recs.filter(r => r.mi !== null && r.date <= w.date).reduce((a, r) => Math.max(a, r.mi), 0) + 5;
  for (const r of recs) if (r.kind === 'Mod') r.mi = recs.filter(x => x.mi !== null && x.date <= r.date).reduce((a, x) => Math.max(a, x.mi), 0) + 3;
  $('dash').scrollIntoView({ behavior: 'smooth' });
  commit(withRecords(recs), 'Sample data loaded — explore, then erase it from Backup & restore.', () => commit(before, 'Sample data removed.'));
}

/* ---------------- misc UI ---------------- */
let toastTimer;
function toast(msg, undo) {
  const t = $('toast');
  t.replaceChildren(h('span', { text: msg }));
  if (undo) t.append(h('button', { type: 'button', text: 'Undo', onclick: () => { t.classList.remove('show'); undo(); } }));
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 6000 : 3200);
}
function animateNumber(el, value, format) {
  const prev = el._v ?? null;
  el._v = value;
  if (value === null || prev === null || prev === value || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = format(value); return; }
  const t0 = performance.now(), dur = 700;
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3; el.textContent = format(prev + (value - prev) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

for (const b of document.querySelectorAll('[data-add]')) b.addEventListener('click', () => openEntry(b.dataset.add));
$('q').addEventListener('input', e => { query = e.target.value; shown = 20; renderLog(derive()); });
for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => {
  view = b.dataset.view;
  document.querySelectorAll('[data-view]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  renderCharts(derive());
};
$('theme').onclick = () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(THEME, next); } catch {}
  syncTheme();
  renderCharts(derive());
};
function syncTheme() {
  const t = document.documentElement.dataset.theme;
  $('theme').setAttribute('aria-label', `Switch to ${t === 'light' ? 'dark' : 'light'} theme`);
  document.querySelector('meta[name=theme-color]').content = t === 'light' ? '#f4f2eb' : '#0c0f11';
}
// Active section in the nav
const navLinks = [...document.querySelectorAll('.top nav a')];
const io = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) navLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
}, { rootMargin: '-45% 0px -50% 0px' });
['dash', 'service', 'trends', 'log', 'vehicle'].forEach(id => io.observe($(id)));
let rz;
new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => renderCharts(derive()), 120); }).observe($('trends'));
window.addEventListener('scroll', hideTip, { passive: true });

load();
syncTheme();
render();

// Home-screen shortcuts: ?add=Fuel etc.
const wanted = new URLSearchParams(location.search).get('add');
if (KINDS.includes(wanted)) { history.replaceState(null, '', location.pathname); openEntry(wanted); }

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
