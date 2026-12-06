'use strict';
/* Mustang — a simple fuel, mileage and service log. Everything stays in this browser. */

const STORE = 'fastback-file.v2';
const LEGACY = 'fastback-file.records.v1';
const PHOTO = 'fastback-file.photo';
const DAY = 864e5;
const PAGE = 15;

const ICON = {
  Fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M7 8h5M15 10h2a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  Service: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4Z"/>',
  Mileage: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/>',
  Mod: '<path d="M12 3l2.3 5.3 5.7.5-4.3 3.8 1.3 5.6L12 15.3 7 18.2l1.3-5.6L4 8.8l5.7-.5Z"/>',
};

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const money = (n, d = 2) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d });
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = s => { const d = parse(s); const y = d.getFullYear() === new Date().getFullYear() ? '' : `, ${d.getFullYear()}`; return `${MON[d.getMonth()]} ${d.getDate()}${y}`; };
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s));
const isMi = n => Number.isInteger(n) && n >= 0 && n <= 9999999;
const plural = (n, one, many) => `${fmt(n)} ${Math.round(n) === 1 ? one : many}`;
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'svg') e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${v}</svg>`; // our own static icons only
    else if (k.startsWith('on')) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}

/* ---------- data ---------- */
// Storage format v2 is shared with earlier versions of this site, so nothing is lost on upgrade.
let state = { v: 2, records: [], profile: {}, plan: [] };

function validRecord(r) {
  return r && typeof r.id === 'string' && ['Fuel', 'Service', 'Mileage', 'Mod', 'Reminder'].includes(r.kind) && isDate(r.date) &&
    (r.mi === null || isMi(r.mi)) && (r.kind === 'Reminder' || r.kind === 'Mod' || r.mi !== null) &&
    typeof r.note === 'string' && r.note.length <= 140 &&
    Number.isFinite(r.cost) && r.cost >= 0 && r.cost <= 999999 &&
    Number.isFinite(r.gal) && r.gal >= 0 && r.gal <= 999 && (r.kind !== 'Fuel' || r.gal > 0) &&
    typeof r.full === 'boolean' && Array.isArray(r.items);
}
const TAGS = [[/oil/i, 'oil'], [/rotat/i, 'rotate'], [/cabin/i, 'cabin'], [/air filter/i, 'engair']];
function normalize(data) {
  if (Array.isArray(data)) { // v1: a plain array
    data = { v: 2, records: data.map(r => ({ ...r, id: uid(), shop: '', full: true, due: '', cost: r.kind === 'Fuel' ? r.cost : 0,
      items: r.kind === 'Service' ? TAGS.filter(([re]) => re.test(r.note || '')).map(([, t]) => t) : [] })) };
  }
  if (!data || data.v !== 2 || !Array.isArray(data.records)) throw Error('bad');
  const records = data.records.map(r => ({ shop: '', due: '', items: [], full: true, cost: 0, gal: 0, note: '', ...r, id: r.id || uid(), mi: r.mi ?? null }));
  if (!records.every(validRecord)) throw Error('bad');
  return { ...data, records, profile: data.profile && typeof data.profile === 'object' ? data.profile : {}, plan: Array.isArray(data.plan) ? data.plan : [] };
}
function load() {
  try {
    const raw = localStorage.getItem(STORE) || localStorage.getItem(LEGACY);
    if (raw) state = normalize(JSON.parse(raw));
  } catch { setTimeout(() => toast('Saved entries could not be read. Restore a backup in Settings.'), 400); }
}
function save(next, message, undo) {
  try { localStorage.setItem(STORE, JSON.stringify(next)); }
  catch { toast('Could not save. Browser storage may be full.'); return false; }
  state = next;
  render();
  if (message) toast(message, undo);
  return true;
}
const withRecords = records => ({ ...state, records });
const carName = () => state.profile.name || 'Mustang';
const tagline = () => state.profile.tagline ?? '2024 EcoBoost · White';
const oilEvery = () => state.profile.oilEvery || state.plan.find(p => p.id === 'oil')?.mi || 10000;
const isOil = r => r.kind === 'Service' && r.items.includes('oil');

/* ---------- numbers ---------- */
function compute() {
  const readings = state.records.filter(r => r.kind !== 'Reminder' && r.mi !== null);
  const odo = readings.length ? Math.max(...readings.map(r => r.mi)) : null;

  // MPG, full-tank method: miles between two full fills ÷ all gallons pumped in between.
  const fuel = state.records.filter(r => r.kind === 'Fuel').sort((a, b) => a.mi - b.mi || a.date.localeCompare(b.date));
  const mpgById = {};
  let anchor = null, gal = 0, dist = 0, totalGal = 0;
  for (const f of fuel) {
    if (!anchor) { if (f.full) anchor = f; continue; }
    gal += f.gal;
    if (f.full) {
      const d = f.mi - anchor.mi;
      // Skip impossible results (usually a fill-up that wasn't logged) so they don't skew the average.
      if (d > 0 && gal > 0 && d / gal >= 5 && d / gal <= 80) { mpgById[f.id] = d / gal; dist += d; totalGal += gal; }
      anchor = f; gal = 0;
    }
  }
  const tanks = Object.keys(mpgById).length;
  const mpg = totalGal ? dist / totalGal : null;

  const lastOil = state.records.filter(isOil).sort((a, b) => b.mi - a.mi)[0] || null;
  const oilLeft = lastOil && odo !== null ? lastOil.mi + oilEvery() - odo : null;
  return { odo, mpg, tanks, mpgById, lastOil, oilLeft };
}

/* ---------- render ---------- */
let shown = PAGE;
function render() {
  const c = compute();
  document.title = carName();
  $('name').textContent = carName();
  $('tagline').textContent = tagline();
  $('tagline').hidden = !tagline();

  $('odo').textContent = c.odo === null ? '—' : fmt(c.odo);
  $('mpg').textContent = c.mpg ? c.mpg.toFixed(1) : '—';
  $('mpgSub').textContent = c.mpg ? `avg of ${plural(c.tanks, 'tank', 'tanks')}` : 'after 2 fill-ups';
  const oil = $('oilStat');
  if (c.oilLeft === null) {
    $('oil').textContent = '—'; $('oilSub').textContent = 'not logged yet'; delete oil.dataset.state;
  } else if (c.oilLeft <= 0) {
    $('oil').textContent = 'Due'; $('oilSub').textContent = `${fmt(-c.oilLeft)} mi over`; oil.dataset.state = 'bad';
  } else {
    $('oil').textContent = fmt(c.oilLeft); $('oilSub').textContent = 'miles to go';
    if (c.oilLeft < 1000) oil.dataset.state = 'warn'; else delete oil.dataset.state;
  }

  const rows = state.records.filter(r => r.kind !== 'Reminder').sort((a, b) => b.date.localeCompare(a.date) || (b.mi ?? 0) - (a.mi ?? 0));
  $('count').textContent = rows.length ? plural(rows.length, 'entry', 'entries') : '';
  const list = $('list');
  list.replaceChildren();
  if (!rows.length) {
    list.append(el('li', { class: 'empty' }, el('b', { text: 'No entries yet' }), 'Tap “Add entry” to log a fill-up, a service or your odometer.'));
  }
  for (const r of rows.slice(0, shown)) list.append(el('li', {}, row(r, c)));
  $('more').hidden = rows.length <= shown;
  $('more').textContent = `Show ${Math.min(PAGE, rows.length - shown)} more`;
}
function row(r, c) {
  let title, amount = '', note = '';
  const sub = [short(r.date)];
  if (r.mi !== null) sub.push(`${fmt(r.mi)} mi`);
  if (r.kind === 'Fuel') {
    title = 'Fill-up';
    amount = money(r.cost);
    note = c.mpgById[r.id] ? `${c.mpgById[r.id].toFixed(1)} mpg` : `${+r.gal.toFixed(2)} gal`;
  } else if (r.kind === 'Service') {
    title = r.note || 'Service';
    amount = r.cost ? money(r.cost) : '';
    note = isOil(r) ? 'Oil change' : '';
  } else if (r.kind === 'Mod') {
    title = r.note; amount = r.cost ? money(r.cost) : ''; note = 'Mod';
  } else {
    title = 'Odometer';
  }
  return el('button', { class: 'row', type: 'button', 'data-kind': r.kind, 'aria-label': `${title}, ${sub.join(', ')}${amount ? ', ' + amount : ''}. Edit`, onclick: () => openEntry(r) },
    el('span', { class: 'ic', svg: ICON[r.kind] }),
    el('span', { class: 'main' }, el('b', { text: title }), el('span', { text: sub.join(' · ') })),
    el('span', { class: 'side' }, amount ? el('b', { text: amount }) : null, note ? el('span', { text: note }) : null));
}

/* ---------- photo ---------- */
function showPhoto() {
  let src = null;
  try { src = localStorage.getItem(PHOTO); } catch {}
  $('photoImg').hidden = !src;
  $('photoEmpty').hidden = !!src;
  if (src) $('photoImg').src = src;
  $('photo').setAttribute('aria-label', src ? 'Change car photo' : 'Add a photo of your car');
  $('removePhoto').hidden = !src;
}
async function setPhoto(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / bmp.width);
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * scale), height: Math.round(bmp.height * scale) });
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    localStorage.setItem(PHOTO, cv.toDataURL('image/jpeg', 0.82));
    showPhoto();
    toast('Photo saved.');
  } catch { toast('That photo could not be saved. Try a smaller image.'); }
}
$('photo').onclick = () => $('photoFile').click();
$('changePhoto').onclick = () => $('photoFile').click();
$('photoFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) setPhoto(f); };
$('removePhoto').onclick = () => { localStorage.removeItem(PHOTO); showPhoto(); toast('Photo removed.'); };

/* ---------- entry sheet ---------- */
const sheet = $('entrySheet'), form = $('entryForm');
let editing = null;
function setKind(kind) {
  for (const n of form.querySelectorAll('.k-fuel, .k-service')) {
    const on = kind !== 'Mileage' && n.classList.contains(kind === 'Fuel' ? 'k-fuel' : 'k-service');
    n.hidden = !on;
    n.querySelectorAll('input').forEach(i => (i.disabled = !on));
  }
  $('costLabel').textContent = kind === 'Fuel' ? 'Total paid' : 'Cost';
  $('formError').textContent = '';
  updatePpg();
}
function openEntry(r = null) {
  editing = r;
  form.reset();
  const f = form.elements;
  const kind = r ? (r.kind === 'Mod' ? 'Service' : r.kind) : 'Fuel';
  $('entryTitle').textContent = r ? 'Edit entry' : 'New entry';
  $('types').hidden = !!r;
  f.kind.value = kind;
  f.date.value = r ? r.date : today();
  const odo = compute().odo;
  f.mi.placeholder = odo !== null ? `last ${fmt(odo)}` : 'miles';
  if (r) {
    f.mi.value = r.mi ?? '';
    f.gal.value = r.gal || '';
    f.cost.value = r.cost || '';
    f.note.value = r.note;
    f.full.checked = r.full;
    f.oil.checked = isOil(r);
  }
  $('deleteEntry').hidden = !r;
  setKind(kind);
  sheet.showModal();
  if (!r) setTimeout(() => f.mi.focus(), 50);
}
function updatePpg() {
  const g = parseFloat(form.elements.gal.value), c = parseFloat(form.elements.cost.value);
  $('ppg').textContent = g > 0 && c > 0 ? `${money(c / g, 3)} per gallon` : '';
}
form.addEventListener('change', e => { if (e.target.name === 'kind') setKind(e.target.value); });
form.addEventListener('input', e => { if (e.target.name === 'gal' || e.target.name === 'cost') updatePpg(); $('formError').textContent = ''; });

form.onsubmit = e => {
  e.preventDefault();
  const f = form.elements;
  const kind = editing ? editing.kind : f.kind.value;
  const err = m => { $('formError').textContent = m; };
  const num = v => (v === '' ? null : Number(v));
  const mi = num(f.mi.value);
  const r = {
    ...(editing || { shop: '', due: '' }),
    id: editing?.id || uid(), kind, date: f.date.value, mi,
    gal: kind === 'Fuel' ? num(f.gal.value) ?? 0 : 0,
    cost: kind === 'Mileage' ? 0 : num(f.cost.value) ?? 0,
    note: kind === 'Service' || kind === 'Mod' ? f.note.value.trim() : '',
    full: kind === 'Fuel' ? f.full.checked : true,
  };
  if (kind === 'Service') {
    const others = (editing?.items || []).filter(i => i !== 'oil');
    r.items = f.oil.checked ? ['oil', ...others] : others;
    if (!r.note && f.oil.checked) r.note = 'Oil change';
  } else r.items = editing?.items || [];

  if (!isDate(r.date)) return err('Choose a date.');
  if (r.date > today()) return err('That date is in the future.');
  if (kind !== 'Mod' && mi === null) return err('Enter the odometer reading.');
  if (mi !== null && !isMi(mi)) return err('Odometer should be whole miles.');
  if (kind === 'Fuel' && !(r.gal > 0)) return err('Enter how many gallons.');
  if (kind === 'Fuel' && f.cost.value === '') return err('Enter what you paid.');
  if ((kind === 'Service' || kind === 'Mod') && !r.note) return err('Describe what was done.');
  if (mi !== null) {
    const others = state.records.filter(x => x.id !== r.id && x.kind !== 'Reminder' && x.mi !== null);
    const clash = others.filter(x => x.date < r.date && x.mi > mi).sort((a, b) => b.mi - a.mi)[0] ||
      others.filter(x => x.date > r.date && x.mi < mi).sort((a, b) => a.mi - b.mi)[0];
    if (clash) return err(`Check the odometer: on ${short(clash.date)} it read ${fmt(clash.mi)}.`);
  }
  if (!validRecord(r)) return err('Something in this entry is out of range.');

  const next = editing ? state.records.map(x => (x.id === r.id ? r : x)) : [...state.records, r];
  if (save(withRecords(next))) {
    let msg = editing ? 'Saved.' : { Fuel: 'Fill-up added.', Service: 'Service added.', Mileage: 'Odometer updated.' }[kind];
    if (kind === 'Fuel') { const m = compute().mpgById[r.id]; if (m) msg = `Fill-up added · ${m.toFixed(1)} mpg`; }
    toast(msg);
    sheet.close();
  }
};
$('deleteEntry').onclick = () => {
  const before = state, gone = editing;
  sheet.close();
  save(withRecords(state.records.filter(x => x.id !== gone.id)), 'Entry deleted.', () => save(before, 'Restored.'));
};
$('add').onclick = () => openEntry();
$('more').onclick = () => { shown += PAGE; render(); };

/* ---------- settings ---------- */
const settings = $('settingsSheet'), sForm = $('settingsForm');
$('openSettings').onclick = () => {
  const f = sForm.elements;
  f.name.value = state.profile.name || '';
  f.tagline.value = tagline();
  f.oilEvery.value = oilEvery();
  showPhoto();
  settings.showModal();
};
sForm.onsubmit = e => {
  e.preventDefault();
  const f = sForm.elements;
  const every = Math.round(Number(f.oilEvery.value));
  const profile = { ...state.profile, name: f.name.value.trim() || 'Mustang', tagline: f.tagline.value.trim(),
    oilEvery: every >= 1000 && every <= 30000 ? every : oilEvery() };
  if (save({ ...state, profile })) settings.close();
};
function download(name, type, text) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('backup').onclick = () => download(`mustang-backup-${today()}.json`, 'application/json', JSON.stringify(state, null, 2));
$('csv').onclick = () => {
  const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [['date', 'type', 'odometer', 'gallons', 'cost', 'full_tank', 'oil_change', 'notes']];
  for (const r of [...state.records].filter(r => r.kind !== 'Reminder').sort((a, b) => a.date.localeCompare(b.date)))
    lines.push([r.date, { Fuel: 'Fill-up', Service: 'Service', Mileage: 'Odometer', Mod: 'Mod' }[r.kind], r.mi ?? '', r.gal || '', r.cost || '', r.kind === 'Fuel' ? (r.full ? 'yes' : 'no') : '', isOil(r) ? 'yes' : '', r.note]);
  download(`mustang-log-${today()}.csv`, 'text/csv', lines.map(l => l.map(q).join(',')).join('\n'));
};
$('restore').onclick = () => $('restoreFile').click();
$('restoreFile').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = normalize(JSON.parse(await file.text()));
    if (!confirm(`Replace your log with ${plural(data.records.length, 'entry', 'entries')} from this backup?`)) return;
    const before = state;
    save(data, 'Backup restored.', () => save(before, 'Restore undone.'));
    settings.close();
  } catch { toast('That file isn’t a backup from this site.'); }
};
$('wipe').onclick = () => {
  if (!state.records.length) return toast('There’s nothing to erase.');
  if (!confirm('Erase every entry on this device?')) return;
  const before = state;
  save(withRecords([]), 'All entries erased.', () => save(before, 'Restored.'));
  settings.close();
};
$('demo').onclick = () => {
  if (state.records.length && !confirm('Replace your entries with sample data?')) return;
  const before = state;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const recs = [];
  let d = new Date(Date.now() - 300 * DAY), mi = 4180, sinceOil = 3900;
  recs.push({ id: uid(), kind: 'Mileage', date: iso(d), mi, note: '', shop: '', cost: 0, gal: 0, full: true, items: [], due: '' });
  while (true) {
    d = new Date(d.getTime() + (7 + Math.floor(rnd() * 8)) * DAY);
    if (d > new Date(Date.now() - DAY)) break;
    const trip = Math.round(220 + rnd() * 120);
    const gal = +(trip / (25.8 + rnd() * 3)).toFixed(3);
    mi += trip; sinceOil += trip;
    recs.push({ id: uid(), kind: 'Fuel', date: iso(d), mi, note: '', shop: '', cost: +(gal * (2.95 + rnd() * .4)).toFixed(2), gal, full: true, items: [], due: '' });
    if (sinceOil > 6500) {
      recs.push({ id: uid(), kind: 'Service', date: iso(d), mi: mi + 8, note: 'Oil change & tire rotation', shop: '', cost: 89.95, gal: 0, full: true, items: ['oil', 'rotate'], due: '' });
      sinceOil = 0;
    }
  }
  save(withRecords(recs), 'Sample data loaded.', () => save(before, 'Sample data removed.'));
  settings.close();
};

/* ---------- shared UI ---------- */
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });
let toastTimer;
function toast(msg, undo) {
  const t = $('toast');
  t.replaceChildren(el('span', { text: msg }));
  if (undo) t.append(el('button', { type: 'button', text: 'Undo', onclick: () => { t.classList.remove('show'); undo(); } }));
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), undo ? 6000 : 2800);
}

load();
showPhoto();
render();

// Home-screen shortcut: ?add opens the add sheet straight away.
if (new URLSearchParams(location.search).has('add')) { history.replaceState(null, '', location.pathname); openEntry(); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
