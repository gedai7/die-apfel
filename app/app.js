// Die Apfel – Termine. Local-first appointment book for one therapist.
// All data stays on this device (localStorage). Backup via JSON export.
{
'use strict';

/* ---------- Utilities ---------- */
const KEY = 'dieapfel.termine.v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const fromMin = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const todayStr = () => ymd(new Date());
const DAYS_RO = ['Duminică', 'Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă'];
const DAYS_RO_S = ['Du', 'Lu', 'Ma', 'Mi', 'Jo', 'Vi', 'Sâ'];
const MON_RO = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const DAYS_DE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON_DE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const fmtRo = (s) => { const d = parseYmd(s); return `${DAYS_RO[d.getDay()]}, ${d.getDate()} ${MON_RO[d.getMonth()]}`; };
const fmtDe = (s) => { const d = parseYmd(s); return `${DAYS_DE[d.getDay()]}, ${d.getDate()}. ${MON_DE[d.getMonth()]}`; };
const STATUS = { confirmat: 'Confirmat', efectuat: 'Efectuat', anulat: 'Anulat', neprezentat: 'Nu a venit' };
const ACTIVE = (a) => a.status === 'confirmat' || a.status === 'efectuat';
const wins = (dateStr) => db.settings.hours[parseYmd(dateStr).getDay()] || null;
const ovOf = (dateStr) => (db.overrides && db.overrides[dateStr]) || {};
// every bookable start time of a day: the weekly windows in steps, minus hours Daniela closed, plus extra hours she opened
function dayStarts(dateStr) {
  const ov = ovOf(dateStr); if (ov.closed) return [];
  const st = Number(db.settings.step) || 60; const out = new Set();
  (wins(dateStr) || []).forEach(([f, to]) => { for (let m = toMin(f); m <= toMin(to); m += st) out.add(fromMin(m)); });
  (ov.extra || []).forEach((x) => out.add(x));
  (ov.blocked || []).forEach((x) => out.delete(x));
  return [...out].sort();
}
const dayOpen = (dateStr) => dayStarts(dateStr).length > 0;
function setOv(dateStr, fn) { db.overrides = db.overrides || {}; const o = { closed: false, blocked: [], extra: [], ...(db.overrides[dateStr] || {}) }; fn(o);
  if (!o.closed && !o.blocked.length && !o.extra.length) delete db.overrides[dateStr]; else db.overrides[dateStr] = o; save(); }
const winText = (w) => (w || []).map(([a, b]) => `${a}–${b}`).join(' · ');
const inWins = (start, w) => (w || []).some(([a, b]) => toMin(start) >= toMin(a) && toMin(start) <= toMin(b));
const isEvening = (start) => { const e = db.settings.evening || {}; return !!(e.add && e.from && toMin(start) >= toMin(e.from)); };
const priceFor = (tid, start) => { const t = treat(tid); return t ? Number(t.price) + (isEvening(start) ? Number(db.settings.evening.add) : 0) : 0; };

/* ---------- Data ---------- */
const DEFAULTS = () => ({
  settings: {
    hours: { 0: null, 1: [['12:00', '15:00'], ['16:00', '18:00']], 2: [['12:00', '15:00'], ['16:00', '18:00']], 3: null, 4: [['12:00', '15:00'], ['16:00', '18:00']], 5: [['12:00', '15:00'], ['16:00', '18:00']], 6: null },
    evening: { from: '16:00', add: 20 },
    step: 60, buffer: 10,
    studio: { name: 'Die Apfel', address: 'Via Surpunt 9a, 7018 Flims', phone: '+41 76 257 82 82', therapist: 'Daniela Pipos' },
    treatments: [
      { id: 't1', name: 'Faszienmassage', dur: 75, price: 175 },
      { id: 't2', name: 'Klassische Massage 50', dur: 50, price: 130 },
      { id: 't3', name: 'Klassische Massage 75', dur: 75, price: 175 },
      { id: 't4', name: 'Lymphdrainage', dur: 50, price: 120 },
      { id: 't5', name: 'Fussreflexzonen', dur: 50, price: 130 },
      { id: 't6', name: 'Flimser Alpenkräuter-Stempelmassage', dur: 50, price: 150 },
      { id: 't7', name: 'Himalaya-Salzstein', dur: 75, price: 150 },
      { id: 't8', name: 'Kerzen-Aromaöl', dur: 50, price: 140 },
    ],
    template: 'Guten Tag {vorname}\n\nWir freuen uns auf Sie: {behandlung} am {datum} um {zeit} Uhr.\nDie Apfel, {adresse}\n\nFalls Sie verhindert sind, melden Sie sich bitte unter {telefon}.\n\nHerzliche Grüsse\n{therapeutin}',
  },
  clients: [], appts: [], overrides: {}, demo: false,
});

let db;
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { db = JSON.parse(raw); } } catch (e) { db = null; }
  if (!db || !db.settings) { db = DEFAULTS(); if (!(typeof Sync !== 'undefined' && Sync.on())) seedDemo(); rawSave(); }
  const def = DEFAULTS().settings;
  db.settings = Object.assign({}, def, db.settings);
  db.clients = db.clients || []; db.appts = db.appts || [];
  // older saves stored one [from, to] pair per day; now a day holds a list of start-time windows
  let migrated = false;
  for (let d = 0; d < 7; d++) { const h = db.settings.hours[d]; if (Array.isArray(h) && typeof h[0] === 'string') { db.settings.hours[d] = [h]; migrated = true; } }
  if (!db.settings.evening) { db.settings.evening = { from: '16:00', add: 20 }; migrated = true; }
  // first prototype opened Wed/Sat/Sun with 30-min steps and 15-min breaks: move it to the real schedule
  const oldDays = JSON.stringify([0, 3, 6].map((d) => db.settings.hours[d])) === JSON.stringify([0, 3, 6].map(() => [['12:00', '15:00'], ['16:00', '18:00']])) && !db.settings.hours[1];
  const oldDays14 = JSON.stringify(db.settings.hours[3]) === JSON.stringify([['14:00', '18:00']]) && !db.settings.hours[1];
  if (oldDays || oldDays14) { db.settings.hours = DEFAULTS().settings.hours; if (Number(db.settings.step) === 30) db.settings.step = 60; if (Number(db.settings.buffer) === 15) db.settings.buffer = 10; migrated = true; }
  if (!db.overrides) { db.overrides = {}; migrated = true; }
  if (migrated) rawSave();
}
function rawSave() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('Nu s-a putut salva pe acest dispozitiv.'); } }
function save() { rawSave(); if (typeof Sync !== 'undefined') Sync.track(db); }

function seedDemo() {
  const names = [['Anna Caduff', '+41 79 111 22 33', 'anna.caduff@example.ch', 'Rücken, Nacken nach Bürotag.', ''],
    ['Reto Casutt', '+41 78 222 33 44', '', 'Skilehrer, Oberschenkel.', ''],
    ['Monika Brunner', '+41 76 333 44 55', 'monika.b@example.ch', 'Schwere Beine.', 'Krampfadern – keine tiefe Massage an den Waden.'],
    ['Luca Bundi', '+41 79 444 55 66', '', '', ''],
    ['Sabine Meier', '+41 77 555 66 77', 'sabine.meier@example.ch', 'Feriengast aus Zürich.', ''],
    ['Thomas Gartmann', '+41 78 666 77 88', '', 'Nach Knie-OP (2025).', 'Knie links nicht belasten.']];
  db.clients = names.map(([name, phone, email, notes, contra]) => ({ id: uid(), name, phone, email, notes, contra, created: todayStr() }));
  const open = (d) => !!db.settings.hours[d.getDay()];
  const future = []; const past = [];
  for (let i = 0; future.length < 3 && i < 21; i++) { const d = addDays(new Date(), i); if (open(d)) future.push(ymd(d)); }
  for (let i = 1; past.length < 2 && i < 21; i++) { const d = addDays(new Date(), -i); if (open(d)) past.push(ymd(d)); }
  const T = db.settings.treatments; const C = db.clients;
  const mk = (c, t, date, start, status) => ({ id: uid(), clientId: C[c].id, treatmentId: T[t].id, date, start, dur: T[t].dur, price: T[t].price + (toMin(start) >= 960 ? 20 : 0), status, notes: '', remindedAt: null });
  db.appts = [
    mk(0, 0, past[1], '14:00', 'efectuat'), mk(2, 3, past[1], '16:00', 'efectuat'), mk(1, 1, past[0], '13:00', 'efectuat'), mk(5, 4, past[0], '17:00', 'neprezentat'),
    mk(0, 5, future[0], '12:00', 'confirmat'), mk(4, 0, future[0], '16:00', 'confirmat'), mk(2, 3, future[1], '13:00', 'confirmat'),
    mk(1, 0, future[1], '17:00', 'confirmat'), mk(3, 6, future[2], '14:00', 'confirmat'), mk(5, 4, future[2], '16:00', 'anulat'),
  ];
  db.demo = true;
}

const client = (id) => db.clients.find((c) => c.id === id);
const treat = (id) => db.settings.treatments.find((t) => t.id === id);
const apptEnd = (a) => toMin(a.start) + Number(a.dur || 0);
const dayAppts = (date) => db.appts.filter((a) => a.date === date).sort((a, b) => toMin(a.start) - toMin(b.start));
const initials = (n) => String(n || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

/* ---------- UI helpers ---------- */
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
let lastFocus = null;
function openSheet(title, html, onMount) {
  lastFocus = document.activeElement;
  $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html; $('#sheet').hidden = false;
  document.body.style.overflow = 'hidden';
  if (onMount) onMount($('#sheetBody'));
  const f = $('#sheetBody').querySelector('input,select,textarea,button'); if (f) f.focus({ preventScroll: true });
}
function closeSheet() { if ($('#sheet').hidden) return; $('#sheet').hidden = true; document.body.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
function confirmBox(text, okLabel, onOk) {
  openSheet('Confirmare', `<p>${esc(text)}</p><div class="row"><button type="button" class="btn-red" id="cOk">${esc(okLabel)}</button><button type="button" class="btn-ghost" data-close>Renunță</button></div>`,
    (b) => { $('#cOk', b).onclick = () => { closeSheet(); onOk(); }; });
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copiat.'); }
  catch (e) { openSheet('Copiază manual', `<p class="muted">Selectează textul și copiază-l.</p><textarea class="msg" style="width:100%;min-height:220px" readonly>${esc(text)}</textarea>`); }
}
function download(name, text, type) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (e) { copyText(text); }
}

/* ---------- Reminder text, links, calendar ---------- */
function fillTemplate(a) {
  const c = client(a.clientId) || {}; const t = treat(a.treatmentId) || {}; const s = db.settings.studio;
  return db.settings.template
    .replaceAll('{vorname}', (c.name || '').split(' ')[0]).replaceAll('{name}', c.name || '')
    .replaceAll('{behandlung}', t.name || 'Ihre Behandlung').replaceAll('{datum}', fmtDe(a.date)).replaceAll('{zeit}', a.start)
    .replaceAll('{adresse}', s.address).replaceAll('{telefon}', s.phone).replaceAll('{therapeutin}', s.therapist);
}
const digits = (p) => { let d = String(p || '').replace(/[^\d+]/g, ''); if (d.startsWith('+')) d = d.slice(1); else if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '41' + d.slice(1); return d; };
const smsLink = (c, text) => `sms:${encodeURIComponent(String(c.phone || '').replace(/\s/g, ''))}?body=${encodeURIComponent(text)}`;
const waLink = (c, text) => `https://wa.me/${digits(c.phone)}?text=${encodeURIComponent(text)}`;
const mailLink = (c, text) => `mailto:${encodeURIComponent(c.email || '')}?subject=${encodeURIComponent('Ihr Termin bei Die Apfel')}&body=${encodeURIComponent(text)}`;
const stamp = (date, min) => date.replaceAll('-', '') + 'T' + fromMin(min).replace(':', '') + '00';
function gcalLink(a) {
  const c = client(a.clientId) || {}; const t = treat(a.treatmentId) || {}; const s = db.settings.studio;
  const p = new URLSearchParams({ action: 'TEMPLATE', text: `${c.name || 'Termin'} – ${t.name || 'Massage'}`, dates: `${stamp(a.date, toMin(a.start))}/${stamp(a.date, apptEnd(a))}`, ctz: 'Europe/Zurich', location: s.address, details: `Tel. ${c.phone || '-'}` });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}
function ics(list) {
  const s = db.settings.studio; const now = new Date();
  const dtstamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const e = (v) => String(v).replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const ev = list.map((a) => { const c = client(a.clientId) || {}; const t = treat(a.treatmentId) || {};
    return ['BEGIN:VEVENT', `UID:${a.id}@dieapfel`, `DTSTAMP:${dtstamp}`, `DTSTART;TZID=Europe/Zurich:${stamp(a.date, toMin(a.start))}`, `DTEND;TZID=Europe/Zurich:${stamp(a.date, apptEnd(a))}`,
      `SUMMARY:${e((c.name || 'Termin') + ' – ' + (t.name || 'Massage'))}`, `LOCATION:${e(s.address)}`, `DESCRIPTION:${e('Tel. ' + (c.phone || '-'))}`, 'END:VEVENT'].join('\r\n'); });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Die Apfel//Termine//DE', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
}

/* ---------- Calendar view ---------- */
let selDate = todayStr();
function viewCalendar() {
  const sel = parseYmd(selDate); const mon = addDays(sel, -((sel.getDay() + 6) % 7));
  const days = [...Array(7)].map((_, i) => addDays(mon, i));
  const t = todayStr();
  const daysHtml = days.map((d) => { const s = ymd(d); const n = db.appts.filter((a) => a.date === s && a.status !== 'anulat').length;
    return `<button type="button" class="day${dayOpen(s) ? '' : ' closed'}${s === t ? ' today' : ''}" data-day="${s}" aria-pressed="${s === selDate}" aria-label="${esc(fmtRo(s))}, ${n} programări${dayOpen(s) ? '' : ', închis'}">
      <small>${DAYS_RO_S[d.getDay()]}</small><b>${d.getDate()}</b><span class="dots">${'<i></i>'.repeat(Math.min(n, 4))}</span></button>`; }).join('');
  const list = dayAppts(selDate); const ov = ovOf(selDate); const base = wins(selDate);
  const act = list.filter(ACTIVE); const sum = act.reduce((x, a) => x + Number(a.price || 0), 0);
  const buf = Number(db.settings.buffer) || 0;
  const durs = db.settings.treatments.map((x) => Number(x.dur) || 50); const minDur = Math.min(...durs); const maxDur = Math.max(...durs);
  const starts = dayStarts(selDate);
  const times = new Set(starts); (ov.blocked || []).forEach((x) => times.add(x));
  const rows = [];
  [...times].sort().forEach((tm) => {
    const m = toMin(tm);
    if ((ov.blocked || []).includes(tm) && !ov.closed) { rows.push({ m, kind: 'blocked', tm }); return; }
    if (ov.closed) return;
    if (act.some((a) => toMin(a.start) === m)) return; // the appointment card shows here
    const cover = act.find((a) => toMin(a.start) < m && m < apptEnd(a) + buf);
    if (cover) { rows.push({ m, kind: 'busy', tm, a: cover }); return; }
    const next = act.map((a) => toMin(a.start)).filter((x) => x > m).sort((x, y) => x - y)[0];
    const room = next === undefined ? Infinity : next - buf - m;
    if (room < minDur) { rows.push({ m, kind: 'short', tm, room }); return; }
    rows.push({ m, kind: 'free', tm, room, extra: (ov.extra || []).includes(tm) });
  });
  list.forEach((a) => rows.push({ m: toMin(a.start), kind: 'appt', a }));
  rows.sort((x, y) => x.m - y.m || (x.kind === 'appt' ? -1 : 1));
  const lock = (tm) => `<button type="button" class="mini" data-block="${tm}" aria-label="Închide ora ${tm}" title="Închide ora"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></button>`;
  const rowsHtml = rows.map((r) => {
    if (r.kind === 'free') {
      const tag = isEvening(r.tm) ? `<span class="chip st-seara">seară +CHF ${esc(db.settings.evening.add)}</span>` : '<span class="chip st-early">Early</span>';
      const lim = r.room < maxDur ? ` <span class="chip st-necunoscut">max ${r.room} min</span>` : '';
      const ex = r.extra ? ' <span class="chip st-confirmat">oră extra</span>' : '';
      return `<div class="slot"><time>${r.tm}</time><div class="slot-row"><button type="button" class="free" data-free="${r.tm}">+ Liber ${tag}${lim}${ex}</button>${r.extra ? `<button type="button" class="mini" data-unextra="${r.tm}" aria-label="Scoate ora extra ${r.tm}" title="Scoate ora extra">×</button>` : lock(r.tm)}</div></div>`;
    }
    if (r.kind === 'blocked') return `<div class="slot"><time>${r.tm}</time><div class="slot-row"><div class="shut">Închisă</div><button type="button" class="btn-ghost btn-sm" data-unblock="${r.tm}">Redeschide</button></div></div>`;
    if (r.kind === 'busy') { const c = client(r.a.clientId) || { name: '–' }; return `<div class="slot"><time class="dim">${r.tm}</time><button type="button" class="busy" data-appt="${esc(r.a.id)}">Ocupat · ${esc(c.name)} până la ${fromMin(apptEnd(r.a))}${buf ? ` + ${buf} min pauză` : ''}</button></div>`; }
    if (r.kind === 'short') return `<div class="slot"><time class="dim">${r.tm}</time><div class="busy">Ocupat · prea puțin timp (${Math.max(0, r.room)} min) până la următoarea programare</div></div>`;
    const a = r.a; const c = client(a.clientId) || { name: 'Client șters' }; const tr = treat(a.treatmentId) || { name: '–' };
    const h = Math.max(1, Math.round((Number(a.dur) || 60) / (Number(db.settings.step) || 60)));
    return `<div class="slot"><time>${esc(a.start)}</time><button type="button" class="appt${a.status === 'anulat' ? ' cancelled' : ''}" data-appt="${esc(a.id)}" style="min-height:${h > 1 ? 70 + (h - 1) * 40 : 0}px">
      <h3>${esc(c.name)}<span class="chip st-${esc(a.status)}">${esc(STATUS[a.status] || a.status)}</span></h3>
      <div class="meta">${esc(tr.name)} · ${esc(a.start)}–${fromMin(apptEnd(a))} (${esc(a.dur)} min) · CHF ${esc(a.price)}</div>
      ${c.contra ? `<div class="meta" style="color:var(--warn)">⚠ ${esc(c.contra)}</div>` : ''}</button></div>`;
  }).join('');
  const openNow = starts.length > 0;
  const status = ov.closed ? 'Închisă de tine' : openNow ? `${base ? winText(base) : 'doar ore extra'} · ${act.length} programări · CHF ${sum}` : 'Închis';
  const ctrl = `<div class="row daytools">${ov.closed ? '<button type="button" class="btn-gold btn-sm" data-dayopen>Redeschide ziua</button>' : openNow ? '<button type="button" class="btn-red btn-sm" data-dayclose>Închide toată ziua</button>' : ''}
    ${ov.closed ? '' : '<button type="button" class="btn-ghost btn-sm" data-addextra>+ Oră suplimentară</button>'}</div>`;
  return `<div class="weekbar"><button type="button" class="icon-btn" data-week="-7" aria-label="Săptămâna trecută">‹</button>
    <h1>${MON_RO[sel.getMonth()][0].toUpperCase() + MON_RO[sel.getMonth()].slice(1)} ${sel.getFullYear()}</h1>
    <button type="button" class="icon-btn" data-week="7" aria-label="Săptămâna viitoare">›</button></div>
    <div class="days">${daysHtml}</div>
    <div class="dayhead"><h2>${esc(fmtRo(selDate))}</h2><span>${esc(status)}${selDate !== t ? ` · <a href="#azi" data-today>Azi</a>` : ''}</span></div>
    ${ctrl}
    ${rows.length ? `<div class="slots">${rowsHtml}</div>` : `<div class="closedmsg">${ov.closed ? 'Ai închis această zi. Programările online nu sunt posibile.' : 'Ziua e închisă conform programului.'} <button type="button" class="btn-ghost btn-sm" data-free="12:00">Adaugă totuși o programare</button></div>`}`;
}

function extraSheet() {
  openSheet('Oră suplimentară', `<form class="form" id="xf"><p class="muted">Deschide o oră de început în plus pentru ${esc(fmtRo(selDate))}. Apare ca liberă în calendar și (după legarea la tabel) la rezervarea online.</p>
    <div class="field"><label for="xTime">Ora de început</label><input id="xTime" type="time" step="300" value="19:00"></div>
    <button type="submit" class="btn-gold btn-wide">Deschide ora</button></form>`, (b) => {
    $('#xf', b).onsubmit = (e) => { e.preventDefault(); const tm = $('#xTime', b).value; if (!tm) return;
      setOv(selDate, (o) => { o.closed = false; o.blocked = o.blocked.filter((x) => x !== tm); if (!dayStarts(selDate).includes(tm) && !o.extra.includes(tm)) o.extra.push(tm); o.extra.sort(); });
      closeSheet(); toast(`Ora ${tm} e deschisă.`); render(); };
  });
}

/* ---------- Appointment sheet ---------- */
function apptForm(a) {
  const isNew = !a; const T = db.settings.treatments;
  a = a || { id: null, clientId: '', treatmentId: T[0] && T[0].id, date: selDate, start: '12:00', dur: T[0] ? T[0].dur : 50, price: T[0] ? priceFor(T[0].id, '12:00') : 0, status: 'confirmat', notes: '' };
  const cl = [...db.clients].sort((x, y) => x.name.localeCompare(y.name));
  const c = client(a.clientId);
  openSheet(isNew ? 'Programare nouă' : 'Programare', `
  <form class="form" id="af" novalidate>
    <div class="field"><label for="fClient">Client</label>
      <select id="fClient"><option value="">– alege –</option><option value="__new">+ Client nou</option>${cl.map((x) => `<option value="${esc(x.id)}"${x.id === a.clientId ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
    <div id="newC" hidden class="grid2"><div class="field"><label for="fNName">Nume</label><input id="fNName" autocomplete="off"></div><div class="field"><label for="fNPhone">Telefon</label><input id="fNPhone" type="tel" inputmode="tel"></div></div>
    ${c && c.contra ? `<div class="warn">⚠ ${esc(c.contra)}</div>` : ''}
    <div class="field"><label for="fTreat">Tratament</label><select id="fTreat">${T.map((t) => `<option value="${esc(t.id)}"${t.id === a.treatmentId ? ' selected' : ''}>${esc(t.name)} · ${esc(t.dur)} min · CHF ${esc(t.price)}</option>`).join('')}</select></div>
    <div class="grid2"><div class="field"><label for="fDate">Data</label><input id="fDate" type="date" value="${esc(a.date)}"></div>
      <div class="field"><label for="fStart">Ora</label><input id="fStart" type="time" step="300" value="${esc(a.start)}"></div></div>
    <div class="grid2"><div class="field"><label for="fDur">Durată (min)</label><input id="fDur" type="number" min="10" step="5" inputmode="numeric" value="${esc(a.dur)}"></div>
      <div class="field"><label for="fPrice">Preț (CHF)</label><input id="fPrice" type="number" min="0" step="5" inputmode="numeric" value="${esc(a.price)}"></div></div>
    <div class="muted" id="fHint"></div>
    <div class="field"><label for="fStatus">Stare</label><select id="fStatus">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === a.status ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="field"><label for="fNotes">Note pentru această ședință</label><textarea id="fNotes">${esc(a.notes)}</textarea></div>
    <div id="fMsg"></div>
    <button type="submit" class="btn-gold btn-wide" id="fSave">Salvează</button>
    ${isNew ? '' : `<div class="row"><a class="btn-ghost btn-sm" href="${esc(gcalLink(a))}" target="_blank" rel="noopener">Adaugă în Google Calendar</a>
      <button type="button" class="btn-ghost btn-sm" id="fRem">Reminder</button>
      <button type="button" class="btn-red btn-sm" id="fDel">Șterge</button></div>`}
  </form>`, (b) => {
    let force = false;
    const sel = $('#fClient', b);
    sel.onchange = () => { $('#newC', b).hidden = sel.value !== '__new'; if (sel.value === '__new') $('#fNName', b).focus(); };
    const hint = () => { const st = $('#fStart', b).value; $('#fHint', b).textContent = st && isEvening(st) ? `Programare de seară: preț inclusiv +CHF ${db.settings.evening.add}.` : 'Early Booking: preț normal.'; };
    const reprice = () => { const t = treat($('#fTreat', b).value); const st = $('#fStart', b).value; if (t && st) $('#fPrice', b).value = priceFor(t.id, st); hint(); };
    $('#fTreat', b).onchange = () => { const t = treat($('#fTreat', b).value); if (t) $('#fDur', b).value = t.dur; reprice(); };
    $('#fStart', b).addEventListener('change', reprice); hint();
    b.querySelectorAll('input,select').forEach((el) => el.addEventListener('input', () => { force = false; $('#fSave', b).textContent = 'Salvează'; $('#fMsg', b).innerHTML = ''; }));
    $('#af', b).onsubmit = (e) => {
      e.preventDefault();
      let cid = sel.value; const msg = $('#fMsg', b);
      if (cid === '__new') {
        const name = $('#fNName', b).value.trim(); if (!name) { msg.innerHTML = '<div class="err">Scrie numele clientului nou.</div>'; return; }
        const nc = { id: uid(), name, phone: $('#fNPhone', b).value.trim(), email: '', notes: '', contra: '', created: todayStr() }; db.clients.push(nc); cid = nc.id;
        sel.insertAdjacentHTML('beforeend', `<option value="${esc(nc.id)}">${esc(nc.name)}</option>`); sel.value = nc.id; $('#newC', b).hidden = true;
      }
      if (!cid) { msg.innerHTML = '<div class="err">Alege un client.</div>'; return; }
      const date = $('#fDate', b).value; const start = $('#fStart', b).value; const dur = Number($('#fDur', b).value);
      if (!date || !start || !dur) { msg.innerHTML = '<div class="err">Completează data, ora și durata.</div>'; return; }
      const rec = { ...a, clientId: cid, treatmentId: $('#fTreat', b).value, date, start, dur, price: Number($('#fPrice', b).value) || 0, status: $('#fStatus', b).value, notes: $('#fNotes', b).value.trim() };
      if (a.id && (a.date !== date || a.start !== start)) rec.remindedAt = null;
      const warns = [];
      if (ACTIVE(rec)) {
        const buf = Number(db.settings.buffer) || 0;
        const clash = db.appts.filter((x) => x.id !== a.id && x.date === date && ACTIVE(x) && toMin(start) < apptEnd(x) + buf && toMin(x.start) < toMin(start) + dur + buf);
        clash.forEach((x) => warns.push(`Se suprapune cu ${(client(x.clientId) || {}).name || 'altă programare'} (${x.start}–${fromMin(apptEnd(x))}, cu ${buf} min pauză).`));
        const st = dayStarts(date); const ov2 = ovOf(date);
        if (ov2.closed) warns.push('Ai închis această zi.');
        else if (!st.length) warns.push('Ziua e închisă conform programului.');
        else if ((ov2.blocked || []).includes(start)) warns.push(`Ai închis ora ${start}.`);
        else if (!st.includes(start) && !inWins(start, wins(date))) warns.push(`Ora de început nu e în program (${st.join(', ')}).`);
      }
      if (warns.length && !force) { msg.innerHTML = `<div class="warn">${warns.map(esc).join('<br>')}</div>`; force = true; $('#fSave', b).textContent = 'Salvează oricum'; return; }
      if (a.id) db.appts = db.appts.map((x) => (x.id === a.id ? rec : x)); else db.appts.push({ ...rec, id: uid(), remindedAt: null });
      save(); selDate = date; closeSheet(); toast('Programare salvată.'); render();
    };
    if (!isNew) {
      $('#fDel', b).onclick = () => confirmBox('Ștergi definitiv această programare? Dacă clientul a anulat, mai bine schimbă starea în „Anulat”.', 'Șterge', () => { db.appts = db.appts.filter((x) => x.id !== a.id); save(); toast('Programare ștearsă.'); render(); });
      $('#fRem', b).onclick = () => reminderSheet(a);
    }
  });
}

/* ---------- Clients ---------- */
let clientQuery = '';
function viewClients() {
  const q = clientQuery.trim().toLowerCase(); const t = todayStr();
  const list = db.clients.filter((c) => !q || (c.name + ' ' + c.phone + ' ' + c.email).toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  const rows = list.map((c) => { const ap = db.appts.filter((a) => a.clientId === c.id);
    const last = ap.filter((a) => a.date <= t && a.status === 'efectuat').map((a) => a.date).sort().pop(); const next = ap.filter((a) => a.date >= t && a.status === 'confirmat').map((a) => a.date).sort()[0];
    return `<button type="button" class="item" data-client="${esc(c.id)}"><span class="avatar" aria-hidden="true">${esc(initials(c.name))}</span>
      <span><h3>${esc(c.name)}${c.contra ? ' <span class="chip st-anulat">⚠</span>' : ''}</h3><small>${esc(c.phone || 'fără telefon')}${next ? ` · următoarea: ${esc(fmtRo(next))}` : last ? ` · ultima: ${esc(fmtRo(last))}` : ''}</small></span></button>`; }).join('');
  return `<h1 class="section-title">Clienți <span class="muted">(${db.clients.length})</span></h1>
    <input class="search" id="cq" type="search" placeholder="Caută după nume, telefon, e-mail" value="${esc(clientQuery)}" aria-label="Caută clienți">
    <div class="list" id="clist">${rows || '<div class="empty">Niciun client găsit.</div>'}</div>
    <p style="margin-top:16px"><button type="button" class="btn-ghost btn-wide" id="addClient">+ Client nou</button></p>`;
}
function clientSheet(c) {
  const isNew = !c; c = c || { id: null, name: '', phone: '', email: '', notes: '', contra: '' };
  const hist = isNew ? [] : db.appts.filter((a) => a.clientId === c.id).sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start));
  const total = hist.filter((a) => a.status === 'efectuat').reduce((s, a) => s + Number(a.price || 0), 0);
  openSheet(isNew ? 'Client nou' : c.name, `
  <form class="form" id="cf" novalidate>
    <div class="field"><label for="cName">Nume complet</label><input id="cName" value="${esc(c.name)}" autocomplete="off"></div>
    <div class="grid2"><div class="field"><label for="cPhone">Telefon</label><input id="cPhone" type="tel" inputmode="tel" value="${esc(c.phone)}"></div>
      <div class="field"><label for="cMail">E-mail</label><input id="cMail" type="email" inputmode="email" value="${esc(c.email)}"></div></div>
    <div class="field"><label for="cNotes">Note (motiv, plângeri, preferințe)</label><textarea id="cNotes">${esc(c.notes)}</textarea></div>
    <div class="field"><label for="cContra">Contraindicații / atenție</label><textarea id="cContra" placeholder="ex. sarcină, varice, operații recente">${esc(c.contra)}</textarea></div>
    <div id="cMsg"></div>
    <button type="submit" class="btn-gold btn-wide">Salvează</button>
    ${isNew ? '' : `<div class="row"><button type="button" class="btn-ghost btn-sm" id="cBook">+ Programare</button>
      ${c.phone ? `<a class="btn-ghost btn-sm" href="tel:${esc(String(c.phone).replace(/\s/g, ''))}">Sună ${esc(c.phone)}</a>` : ''}
      <button type="button" class="btn-red btn-sm" id="cDel">Șterge client</button></div>
    <div><div class="lbl">Istoric · ${hist.length} programări · CHF ${total} încasat</div><div class="hist">${hist.map((a) => `<div>${esc(fmtRo(a.date))}, ${esc(a.start)} · ${esc((treat(a.treatmentId) || {}).name || '–')} <span class="chip st-${esc(a.status)}">${esc(STATUS[a.status])}</span>${a.notes ? `<br><span class="muted">${esc(a.notes)}</span>` : ''}</div>`).join('') || '<div class="muted">Încă nicio programare.</div>'}</div></div>`}
  </form>`, (b) => {
    $('#cf', b).onsubmit = (e) => { e.preventDefault();
      const name = $('#cName', b).value.trim(); if (!name) { $('#cMsg', b).innerHTML = '<div class="err">Numele e obligatoriu.</div>'; return; }
      const rec = { ...c, name, phone: $('#cPhone', b).value.trim(), email: $('#cMail', b).value.trim(), notes: $('#cNotes', b).value.trim(), contra: $('#cContra', b).value.trim() };
      if (c.id) db.clients = db.clients.map((x) => (x.id === c.id ? rec : x)); else db.clients.push({ ...rec, id: uid(), created: todayStr() });
      save(); closeSheet(); toast('Client salvat.'); render(); };
    if (!isNew) {
      $('#cBook', b).onclick = () => apptForm({ id: null, clientId: c.id, treatmentId: db.settings.treatments[0].id, date: selDate, start: '12:00', dur: db.settings.treatments[0].dur, price: priceFor(db.settings.treatments[0].id, '12:00'), status: 'confirmat', notes: '' });
      $('#cDel', b).onclick = () => confirmBox(`Ștergi clientul ${c.name} și toate cele ${hist.length} programări ale lui? Nu se poate anula.`, 'Șterge tot', () => {
        db.clients = db.clients.filter((x) => x.id !== c.id); db.appts = db.appts.filter((a) => a.clientId !== c.id); save(); toast('Client șters.'); render(); });
    }
  });
}

/* ---------- Reminders ---------- */
function upcoming(days) {
  const t = todayStr(); const end = ymd(addDays(new Date(), days)); const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  return db.appts.filter((a) => a.status === 'confirmat' && a.date >= t && a.date <= end && !(a.date === t && toMin(a.start) < nowM))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
}
function pendingCount() { return upcoming(2).filter((a) => !a.remindedAt).length; }
function remCard(a) {
  const c = client(a.clientId) || {}; const tr = treat(a.treatmentId) || {};
  return `<div class="card"><h2>${esc(c.name || '–')}</h2><p>${esc(fmtRo(a.date))}, ${esc(a.start)} · ${esc(tr.name || '')}${a.remindedAt ? ` · <span style="color:var(--ok)">trimis ${esc(a.remindedAt)}</span>` : ''}</p>
    <div class="row"><button type="button" class="btn-gold btn-sm" data-remind="${esc(a.id)}">${a.remindedAt ? 'Trimite din nou' : 'Trimite reminder'}</button></div></div>`;
}
function viewReminders() {
  const list = upcoming(7); const tm = ymd(addDays(new Date(), 1)); const t = todayStr();
  const soon = list.filter((a) => a.date <= tm); const later = list.filter((a) => a.date > tm);
  return `<h1 class="section-title">Remindere</h1>
    <p class="muted">Mesajul e gata scris în germană. Alege SMS, WhatsApp sau e-mail, trimite-l din telefon, apoi bifează „Trimis”.</p>
    <h2 style="font-size:21px;margin:18px 0 10px">Azi și mâine</h2>${soon.map(remCard).join('') || '<div class="empty">Nicio programare confirmată pentru azi sau mâine.</div>'}
    <h2 style="font-size:21px;margin:22px 0 10px">Următoarele 7 zile</h2>${later.map(remCard).join('') || '<div class="empty">Nimic în următoarele zile.</div>'}
    <p class="muted" style="margin-top:18px">Azi: ${esc(fmtRo(t))}. Trimiterea complet automată (fără apăsare) cere un server – e pregătită ca etapa a doua.</p>`;
}
function reminderSheet(a) {
  const c = client(a.clientId) || {}; const text = fillTemplate(a);
  openSheet(`Reminder · ${c.name || ''}`, `
    <div class="msg" id="rText">${esc(text)}</div>
    <div class="form">
      ${c.phone ? `<a class="btn-gold btn-wide" href="${esc(waLink(c, text))}" target="_blank" rel="noopener">WhatsApp</a><a class="btn-ghost btn-wide" href="${esc(smsLink(c, text))}">SMS către ${esc(c.phone)}</a>` : '<div class="warn">Clientul nu are telefon salvat.</div>'}
      ${c.email ? `<a class="btn-ghost btn-wide" href="${esc(mailLink(c, text))}">E-mail către ${esc(c.email)}</a>` : ''}
      <button type="button" class="btn-ghost btn-wide" id="rCopy">Copiază textul</button>
      <button type="button" class="btn-gold btn-wide" id="rDone">${a.remindedAt ? 'Marchează ca netrimis' : 'Trimis ✓'}</button>
    </div>`, (b) => {
    $('#rCopy', b).onclick = () => copyText(text);
    $('#rDone', b).onclick = () => { const d = new Date(); a.remindedAt = a.remindedAt ? null : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}. ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      db.appts = db.appts.map((x) => (x.id === a.id ? a : x)); save(); closeSheet(); toast(a.remindedAt ? 'Marcat ca trimis.' : 'Marcat ca netrimis.'); render(); };
  });
}

/* ---------- Settings ---------- */
function viewSettings() {
  const s = db.settings; const order = [1, 2, 3, 4, 5, 6, 0];
  return `<h1 class="section-title">Setări</h1>
  <div class="card"><h2>Program și prețuri</h2><p>Zilele bifate apar ca deschise în calendar.</p>
    <div class="hours">${order.map((d) => { const h = s.hours[d] || []; const w1 = h[0] || ['12:00', '15:00']; const w2 = h[1] || ['', '']; const off = h.length ? '' : ' disabled';
      return `<div class="hday"><label><input type="checkbox" data-hday="${d}"${h.length ? ' checked' : ''}> ${DAYS_RO[d]}</label>
      <div class="hwin"><input type="time" data-w="${d}-0-0" value="${esc(w1[0])}" aria-label="${DAYS_RO[d]}, interval 1 de la"${off}><span>–</span><input type="time" data-w="${d}-0-1" value="${esc(w1[1])}" aria-label="${DAYS_RO[d]}, interval 1 până la"${off}></div>
      <div class="hwin"><input type="time" data-w="${d}-1-0" value="${esc(w2[0])}" aria-label="${DAYS_RO[d]}, interval 2 de la"${off}><span>–</span><input type="time" data-w="${d}-1-1" value="${esc(w2[1])}" aria-label="${DAYS_RO[d]}, interval 2 până la"${off}></div></div>`; }).join('')}</div>
    <p style="margin-top:10px">Intervalele sunt orele de <b>început</b> permise. Al doilea interval e opțional.</p>
    <div class="grid2"><div class="field"><label for="sEveFrom">Supliment seară de la</label><input id="sEveFrom" type="time" value="${esc((s.evening || {}).from || '16:00')}"></div>
      <div class="field"><label for="sEveAdd">Supliment seară (CHF)</label><input id="sEveAdd" type="number" min="0" step="5" value="${esc((s.evening || {}).add ?? 20)}"></div></div>
    <div class="grid2" style="margin-top:12px"><div class="field"><label for="sStep">Interval calendar (min)</label><input id="sStep" type="number" min="5" step="5" value="${esc(s.step)}"></div>
      <div class="field"><label for="sBuf">Pauză între clienți (min)</label><input id="sBuf" type="number" min="0" step="5" value="${esc(s.buffer)}"></div></div></div>
  <div class="card"><h2>Tratamente</h2><p>Pe fiecare rând: numele, apoi durata în minute și prețul în CHF.</p><div id="tlist">${s.treatments.map((t) => `<div class="trow" data-tid="${esc(t.id)}"><input value="${esc(t.name)}" aria-label="Nume tratament"><input type="number" value="${esc(t.dur)}" aria-label="Durată (min)" title="Durată (min)"><input type="number" value="${esc(t.price)}" aria-label="Preț (CHF)" title="Preț (CHF)"><button type="button" data-tdel aria-label="Șterge tratamentul">×</button></div>`).join('')}</div>
    <button type="button" class="btn-ghost btn-sm" id="tAdd">+ Tratament</button></div>
  <div class="card"><h2>Text reminder (germană)</h2><p>Câmpuri: {vorname} {name} {behandlung} {datum} {zeit} {adresse} {telefon} {therapeutin}</p>
    <div class="field"><textarea id="sTpl" style="min-height:200px" aria-label="Text reminder">${esc(s.template)}</textarea></div>
    <div class="grid2" style="margin-top:10px"><div class="field"><label for="sAddr">Adresa</label><input id="sAddr" value="${esc(s.studio.address)}"></div><div class="field"><label for="sTel">Telefon studio</label><input id="sTel" value="${esc(s.studio.phone)}"></div></div></div>
  <button type="button" class="btn-gold btn-wide" id="sSave" style="margin-bottom:14px">Salvează setările</button>
  <div class="card" id="syncCard"><h2>Tabel Google și Google Calendar</h2>
    <p>Când e conectată, aplicația ține clienții, programările și orele închise în tabelul Google „Die Apfel – Baza de date”. Programările făcute pe site apar aici, iar cele confirmate intră automat în Google Calendar. Fără internet lucrezi normal: modificările se trimit când revine conexiunea.</p>
    <p class="sync-line"><span class="sync-dot" id="syncDot2" aria-hidden="true"></span> <strong id="syncStatus">–</strong></p>
    ${Sync.on() ? `<div class="row"><button type="button" class="btn-gold btn-sm" id="syNow">Sincronizează acum</button><button type="button" class="btn-ghost btn-sm" id="syOff">Deconectează</button></div>`
    : `<div class="field"><label for="syUrl">Adresa aplicației web (Apps Script)</label><input id="syUrl" type="url" inputmode="url" value="https://script.google.com/macros/s/AKfycbzfNxMNIuqqxsGj645JDpyEF-WsW-bmIfvC18pIQKQGfA7uhrYPp_FscKrG6uZI8s4a8w/exec" autocomplete="off"></div>
    <div class="field" style="margin-top:10px"><label for="syTok">Cheia de acces</label><input id="syTok" type="password" autocomplete="off"></div>
    <button type="button" class="btn-gold btn-sm" id="syGo" style="margin-top:12px">Conectează</button>`}
    <div class="row" style="margin-top:12px"><button type="button" class="btn-ghost btn-sm" id="icsDl">Exportă viitoarele (.ics)</button><button type="button" class="btn-ghost btn-sm" id="icsCp">Copiază .ics</button></div></div>
  <div class="card"><h2>Copie de siguranță</h2><p>Datele (inclusiv note despre sănătatea clienților) stau pe acest telefon și, dacă e conectat, în tabelul Google. Un backup din când în când nu strică.</p>
    <div class="row"><button type="button" class="btn-ghost btn-sm" id="bkDl">Descarcă backup</button><button type="button" class="btn-ghost btn-sm" id="bkCp">Copiază backup</button>
      <label class="btn-ghost btn-sm" for="bkIn" style="cursor:pointer">Restaurează din fișier</label><input id="bkIn" type="file" accept="application/json,.json" hidden></div></div>
  <div class="card"><h2>Instalare pe Android</h2><p>Deschide aplicația în Chrome pe telefon, apasă meniul ⋮ și alege „Adaugă pe ecranul de pornire” sau „Instalează aplicația”. Apoi se deschide ca o aplicație normală și merge și fără internet.</p></div>
  <button type="button" class="btn-red btn-wide" id="wipe">Șterge toate datele</button>`;
}
function bindSettings(v) {
  Sync.setStatus();
  if ($('#syGo', v)) $('#syGo', v).onclick = async () => { const u = $('#syUrl', v).value, t = $('#syTok', v).value;
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(u.trim())) { toast('Adresa trebuie să fie de forma https://script.google.com/macros/s/…/exec'); return; }
    if (!t.trim()) { toast('Introdu cheia de acces.'); return; }
    $('#syGo', v).disabled = true; $('#syGo', v).textContent = 'Se conectează…';
    if (!(await Sync.connect(u, t))) Sync.disconnect(); render(); };
  if ($('#syNow', v)) $('#syNow', v).onclick = async () => { if (await Sync.pull(false)) toast('Sincronizat.'); };
  if ($('#syOff', v)) $('#syOff', v).onclick = () => confirmBox('Deconectezi telefonul de tabel? Datele rămân și pe telefon, și în tabel.', 'Deconectează', () => { Sync.disconnect(); render(); });
  v.querySelectorAll('[data-hday]').forEach((cb) => cb.onchange = () => { const d = cb.dataset.hday; v.querySelectorAll(`[data-w^="${d}-"]`).forEach((x) => { x.disabled = !cb.checked; }); });
  $('#tAdd', v).onclick = () => $('#tlist', v).insertAdjacentHTML('beforeend', `<div class="trow" data-tid="${uid()}"><input placeholder="Tratament nou" aria-label="Nume tratament"><input type="number" value="50" aria-label="Durată"><input type="number" value="120" aria-label="Preț"><button type="button" data-tdel aria-label="Șterge tratamentul">×</button></div>`);
  $('#tlist', v).onclick = (e) => { const b = e.target.closest('[data-tdel]'); if (b) b.closest('.trow').remove(); };
  $('#sSave', v).onclick = () => {
    const s = db.settings; const hours = {};
    for (let d = 0; d < 7; d++) {
      if (!v.querySelector(`[data-hday="${d}"]`).checked) { hours[d] = null; continue; }
      const w = [0, 1].map((k) => [v.querySelector(`[data-w="${d}-${k}-0"]`).value, v.querySelector(`[data-w="${d}-${k}-1"]`).value]).filter(([a, b]) => a && b);
      if (w.some(([a, b]) => toMin(b) < toMin(a))) { toast(`${DAYS_RO[d]}: un interval se termină înainte să înceapă.`); return; }
      hours[d] = w.length ? w : null;
    }
    const tr = [...v.querySelectorAll('.trow')].map((r) => { const i = r.querySelectorAll('input'); return { id: r.dataset.tid, name: i[0].value.trim(), dur: Number(i[1].value) || 50, price: Number(i[2].value) || 0 }; }).filter((t) => t.name);
    if (!tr.length) { toast('Păstrează cel puțin un tratament.'); return; }
    Object.assign(s, { hours, treatments: tr, step: Math.max(5, Number($('#sStep', v).value) || 30), buffer: Math.max(0, Number($('#sBuf', v).value) || 0), template: $('#sTpl', v).value, evening: { from: $('#sEveFrom', v).value || '16:00', add: Math.max(0, Number($('#sEveAdd', v).value) || 0) } });
    s.studio = { ...s.studio, address: $('#sAddr', v).value.trim(), phone: $('#sTel', v).value.trim() };
    save(); toast('Setări salvate.'); render();
  };
  const fut = () => db.appts.filter((a) => a.date >= todayStr() && a.status === 'confirmat');
  $('#icsDl', v).onclick = () => download('die-apfel-termine.ics', ics(fut()), 'text/calendar');
  $('#icsCp', v).onclick = () => copyText(ics(fut()));
  const backup = () => JSON.stringify({ ...db, exportedAt: new Date().toString() }, null, 1);
  $('#bkDl', v).onclick = () => download(`die-apfel-backup-${todayStr()}.json`, backup(), 'application/json');
  $('#bkCp', v).onclick = () => copyText(backup());
  $('#bkIn', v).onchange = (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader();
    r.onload = () => { try { const d = JSON.parse(r.result); if (!d.settings || !Array.isArray(d.clients) || !Array.isArray(d.appts)) throw 0;
      confirmBox(`Înlocuiești datele actuale cu backup-ul (${d.clients.length} clienți, ${d.appts.length} programări)?`, 'Restaurează', () => { db = d; save(); load(); toast('Backup restaurat.'); render(); });
    } catch (x) { toast('Fișierul nu e un backup valid.'); } }; r.readAsText(f); };
  $('#wipe', v).onclick = () => confirmBox('Ștergi toți clienții și toate programările de pe acest telefon? Fă înainte un backup.', 'Șterge tot', () => { const st = db.settings; db = DEFAULTS(); db.settings = st; save(); toast('Date șterse.'); render(); });
}

/* ---------- Router ---------- */
const TITLES = { azi: 'Programări', clienti: 'Clienți', remindere: 'Remindere', setari: 'Setări' };
function route() { const h = location.hash.slice(1); return TITLES[h] ? h : 'azi'; }
function render() {
  const r = route(); const v = $('#view');
  v.innerHTML = r === 'clienti' ? viewClients() : r === 'remindere' ? viewReminders() : r === 'setari' ? viewSettings() : viewCalendar();
  $('#viewTitle').textContent = TITLES[r];
  document.querySelectorAll('.tabs a').forEach((a) => { if (a.dataset.tab === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const n = pendingCount(); const bd = $('#remBadge'); bd.hidden = !n; bd.textContent = n;
  $('#demoBar').hidden = !db.demo;
  if (r === 'setari') bindSettings(v);
  if (r === 'clienti') { const q = $('#cq', v); q.oninput = () => { clientQuery = q.value; const pos = q.selectionStart; render(); const nq = $('#cq'); nq.focus(); nq.setSelectionRange(pos, pos); }; }
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-day],[data-week],[data-free],[data-appt],[data-client],[data-remind],[data-close],[data-today],[data-block],[data-unblock],[data-unextra],[data-dayclose],[data-dayopen],[data-addextra],#addClient');
  if (!t) return;
  if (t.matches('[data-close]')) return closeSheet();
  if (t.dataset.day) { selDate = t.dataset.day; return render(); }
  if (t.dataset.week) { selDate = ymd(addDays(parseYmd(selDate), Number(t.dataset.week))); return render(); }
  if (t.matches('[data-today]')) { e.preventDefault(); selDate = todayStr(); if (route() !== 'azi') location.hash = 'azi'; return render(); }
  if (t.dataset.block) { const tm = t.dataset.block; setOv(selDate, (o) => { if (!o.blocked.includes(tm)) o.blocked.push(tm); }); toast(`Ora ${tm} e închisă.`); return render(); }
  if (t.dataset.unblock) { const tm = t.dataset.unblock; setOv(selDate, (o) => { o.blocked = o.blocked.filter((x) => x !== tm); }); toast(`Ora ${tm} e redeschisă.`); return render(); }
  if (t.dataset.unextra) { const tm = t.dataset.unextra; setOv(selDate, (o) => { o.extra = o.extra.filter((x) => x !== tm); }); toast(`Ora extra ${tm} a fost scoasă.`); return render(); }
  if (t.matches('[data-dayclose]')) { const n = db.appts.filter((a) => a.date === selDate && a.status === 'confirmat').length;
    const doIt = () => { setOv(selDate, (o) => { o.closed = true; }); toast('Ziua e închisă.'); render(); };
    return n ? confirmBox(`În această zi ai ${n} programări confirmate. Ele rămân; închiderea oprește doar rezervările noi. Închizi ziua?`, 'Închide ziua', doIt) : doIt(); }
  if (t.matches('[data-dayopen]')) { setOv(selDate, (o) => { o.closed = false; }); toast('Ziua e redeschisă.'); return render(); }
  if (t.matches('[data-addextra]')) return extraSheet();
  if (t.dataset.free) { const T = db.settings.treatments[0]; return apptForm({ id: null, clientId: '', treatmentId: T.id, date: selDate, start: t.dataset.free, dur: T.dur, price: priceFor(T.id, t.dataset.free), status: 'confirmat', notes: '' }); }
  if (t.dataset.appt) { const a = db.appts.find((x) => x.id === t.dataset.appt); if (a) apptForm({ ...a }); return; }
  if (t.dataset.client) { const c = client(t.dataset.client); if (c) clientSheet({ ...c }); return; }
  if (t.dataset.remind) { const a = db.appts.find((x) => x.id === t.dataset.remind); if (a) reminderSheet({ ...a }); return; }
  if (t.id === 'addClient') clientSheet(null);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
$('#btnNew').onclick = () => apptForm(null);
$('#btnClearDemo').onclick = () => confirmBox('Ștergi clienții și programările de test? Setările rămân.', 'Șterge exemplele', () => { const st = db.settings; db = DEFAULTS(); db.settings = st; db.demo = false; save(); toast('Exemplele au fost șterse.'); render(); });
window.addEventListener('hashchange', () => { closeSheet(); render(); window.scrollTo(0, 0); });

window.DieApfel = { get db() { return db; }, toast, rawSave, render, save, setOv };
load(); render(); Sync.setStatus(); Sync.pull(true);
if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* preview frames refuse service workers */ } }
}
