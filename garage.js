'use strict';
const key = 'fastback-file.records.v1';
const $ = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const form = $('entry');
const kinds = ['Mileage', 'Fuel', 'Reminder', 'Service'];
const money = value => value.toLocaleString('en-US', {style:'currency', currency:'USD'});
let records = [];
let kind;
let editing;
function valid(row) {
  return row && kinds.includes(row.kind) && typeof row.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isFinite(Date.parse(row.date)) &&
    Number.isInteger(row.mi) && row.mi >= 0 && row.mi <= 9999999 &&
    typeof row.note === 'string' && row.note.length <= 140 &&
    Number.isFinite(row.cost) && row.cost >= 0 && row.cost <= 999999 &&
    Number.isFinite(row.gal) && row.gal >= 0 && row.gal <= 999 &&
    (row.kind !== 'Fuel' || row.gal > 0);
}
function parse(text) {
  const data = JSON.parse(text);
  if (!Array.isArray(data) || !data.every(valid)) throw Error('Invalid records');
  return data;
}
function save(next) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
    records = next;
    render();
    $('message').textContent = 'Logbook saved.';
    return true;
  } catch {
    alert('Could not save the logbook. Check browser storage and try again.');
    return false;
  }
}
function render() {
  const readings = records.filter(r => r.kind !== 'Reminder');
  const miles = readings.reduce((max,r) => Math.max(max,r.mi),0);
  const pending = records.filter(r => r.kind === 'Reminder').sort((a,b) => a.mi-b.mi);
  $('miles').textContent = readings.length ? miles.toLocaleString()+' mi' : '—';
  const next = pending[0];
  $('next').textContent = !next ? 'None set' : !readings.length ? 'At '+next.mi.toLocaleString()+' mi' :
    next.mi <= miles ? 'Due now' : (next.mi-miles).toLocaleString()+' mi left';
  $('spend').textContent = money(records.reduce((sum,r) => sum+(r.kind === 'Fuel' ? r.cost : 0),0));
  const list = $('records');
  list.replaceChildren();
  if (!records.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Your logbook is empty. Start with your current mileage or your last service.';
    list.append(empty);
  }
  for (const row of [...records].reverse().sort((a,b) => b.date.localeCompare(a.date))) {
    const line = document.createElement('div');
    line.className = 'row';
    const body = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = row.kind + (row.note ? ' · '+row.note : '');
    const detail = document.createElement('span');
    const fields = [row.date, (row.kind === 'Reminder' ? 'Due at ' : '')+row.mi.toLocaleString()+' mi'];
    if (row.kind === 'Fuel') fields.push(row.gal+' gal',money(row.cost));
    detail.textContent = fields.join(' · ');
    body.append(title,detail);
    const remove = document.createElement('button');
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label','Remove '+title.textContent+' from '+row.date);
    remove.onclick = () => {
      if (confirm('Remove this logbook entry?')) save(records.filter(r => r !== row));
    };
    const edit = document.createElement('button');
    edit.textContent = 'Edit';
    edit.onclick = () => openEntry(row.kind,row);
    const actions = document.createElement('div');
    actions.className = 'tools';
    actions.append(edit,remove);
    line.append(body,actions);
    list.append(line);
  }
}
function openEntry(type, existing = null) {
    editing = existing;
    kind = type;
    form.reset();
    const today = new Date();
    form.elements.date.value = new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
    $('heading').textContent = {Fuel:'Log a fill-up',Mileage:'Update mileage',Service:'Log service',Reminder:'Set a reminder'}[kind];
    $('mileLabel').textContent = kind === 'Reminder' ? 'Service due at (mi)' : 'Odometer (mi)';
    $('descLabel').hidden = !['Service','Reminder'].includes(kind);
    form.elements.note.required = !$('descLabel').hidden;
    for (const id of ['galLabel','costLabel']) {
      $(id).hidden = kind !== 'Fuel';
      $(id).querySelector('input').required = kind === 'Fuel';
      $(id).querySelector('input').disabled = kind !== 'Fuel';
    }
    if (existing) {
      $('heading').textContent = 'Edit '+type.toLowerCase();
      for (const field of ['date','mi','note','cost','gal']) form.elements[field].value = existing[field];
    }
    dialog.showModal();
}
for (const button of document.querySelectorAll('[data-kind]')) {
  button.onclick = () => openEntry(button.dataset.kind);
}
$('cancel').onclick = () => dialog.close();
form.onsubmit = event => {
  event.preventDefault();
  const f = form.elements;
  const row = {kind,date:f.date.value,mi:Number(f.mi.value),note:f.note.value.trim(),gal:Number(f.gal.value),cost:Number(f.cost.value)};
  if (valid(row) && save(editing ? records.map(item => item === editing ? row : item) : [...records,row])) dialog.close();
};
$('backup').onclick = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mustang-logbook.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};
$('restore').onclick = () => $('file').click();
$('file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const data = parse(await file.text());
    if (confirm('Replace this logbook with '+data.length+' backed-up entries?')) save(data);
  } catch {
    $('message').textContent = 'Could not read this file as a Fastback File backup.';
  }
  event.target.value = '';
};
try { records = parse(localStorage.getItem(key) || '[]'); }
catch { $('message').textContent = 'Saved records could not be loaded. Restore a backup to recover them.'; }
render();
