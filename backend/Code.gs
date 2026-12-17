/**
 * Die Apfel – backend (Google Apps Script project "Die Apfel – Backend", account dieapfel68, reads the sheet "Die Apfel – Baza de date").
 *
 * Public:  GET  ?action=availability&from=YYYY-MM-DD&days=21&treatment=t2
 *          POST {action:'book', treatmentId, date, time, name, phone, email, note, website(honeypot)}
 * Admin:   every call carries token = Script Property ADMIN_TOKEN (created by setup()).
 *          GET  ?action=dump&token=…
 *          POST {action:'saveAppt'|'deleteAppt'|'saveClient'|'deleteClient'|'setException'|'saveSettings', token, …}
 * Triggers: sendReminders() every hour (created by setup()).
 */

const TZ = 'Europe/Zurich';
const SHEET_ID = '1Tkc0zJ2kUNvRCVlcJgP4mr8wK0wTzLLJmJBBwqo__dk';
let _ss = null;
function book_() { return _ss || (_ss = SpreadsheetApp.openById(SHEET_ID)); }
const SH = { clients: 'Clienti', appts: 'Programari', treat: 'Tratamente', set: 'Setari', exc: 'Exceptii' };
const C_COLS = ['id', 'nume', 'telefon', 'email', 'note', 'contraindicatii', 'adresa', 'creat', 'sursa'];
const A_COLS = ['id', 'client_id', 'data', 'ora', 'durata', 'tratament_id', 'tratament', 'pret', 'status', 'status_bookly', 'note', 'reminder_trimis', 'creat', 'sursa', 'gcal_id'];
const E_COLS = ['data', 'tip', 'ora', 'nota'];
const ACTIVE = ['confirmat', 'efectuat'];
const DAY_KEYS = ['program_duminica', 'program_luni', 'program_marti', 'program_miercuri', 'program_joi', 'program_vineri', 'program_sambata'];

/* ---------------- entry points ---------------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.action === 'availability') return json(availability(p.from, Number(p.days) || 21, p.treatment));
    if (p.action === 'dump') { auth(p.token); return json(dump()); }
    if (p.action === 'ping') return json({ ok: true, time: now() });
    return json({ ok: false, error: 'unknown action' });
  } catch (err) { return json({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return json({ ok: false, error: 'bad json' }); }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    clearAvail_();
    if (b.action === 'book') return json(book(b));
    auth(b.token);
    switch (b.action) {
      case 'saveAppt': return json({ ok: true, appt: saveAppt(b.appt) });
      case 'deleteAppt': deleteAppt(b.id); return json({ ok: true });
      case 'saveClient': return json({ ok: true, client: saveClient(b.client) });
      case 'deleteClient': deleteClient(b.id); return json({ ok: true });
      case 'setException': setException(b.date, b.ov || {}); return json({ ok: true });
      case 'saveSettings': saveSettings(b.settings || {}); return json({ ok: true, settings: settings() });
      default: return json({ ok: false, error: 'unknown action' });
    }
  } catch (err) {
    return json({ ok: false, error: String(err.message || err) });
  } finally { try { lock.releaseLock(); } catch (x) { /* not held */ } }
}

/* ---------------- helpers ---------------- */
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function auth(token) {
  const t = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
  if (!t || token !== t) throw new Error('unauthorized');
}
function now() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function sheet(name) { const s = book_().getSheetByName(name); if (!s) throw new Error('missing sheet ' + name); return s; }
function toMin(t) { const p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }
function fromMin(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
function addDays(ymd, n) { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd'); }
function dow(ymd) { return new Date(ymd + 'T12:00:00Z').getUTCDay(); }
function cleanTime(v) { const s = String(v || '').trim(); const m = s.match(/^(\d{1,2}):(\d{2})/); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : s; }
function cleanDate(v) { const s = String(v || '').trim(); const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : s; }
function uid(prefix) { return prefix + Utilities.getUuid().slice(0, 8); }

function readTable(name, cols) {
  const s = sheet(name); const n = s.getLastRow();
  if (n < 2) return [];
  return s.getRange(2, 1, n - 1, cols.length).getDisplayValues().map((r, i) => {
    const o = { _row: i + 2 }; cols.forEach((c, k) => { o[c] = r[k]; }); return o;
  }).filter((o) => o[cols[0]] !== '' || name === SH.exc);
}
function writeRow(name, cols, obj, row) {
  const s = sheet(name);
  const vals = [cols.map((c) => (obj[c] === undefined || obj[c] === null ? '' : String(obj[c])))];
  if (row) s.getRange(row, 1, 1, cols.length).setValues(vals);
  else s.getRange(s.getLastRow() + 1, 1, 1, cols.length).setValues(vals);
}

/* ---------------- settings ---------------- */
function settings() {
  const kv = {};
  readTable(SH.set, ['cheie', 'valoare', 'explicatie']).forEach((r) => { kv[r.cheie] = r.valoare; });
  const hours = {};
  DAY_KEYS.forEach((k, d) => {
    const w = String(kv[k] || '').split(',').map((x) => x.trim()).filter(Boolean)
      .map((x) => x.split('-').map(cleanTime)).filter((p) => p.length === 2 && p[0] && p[1]);
    hours[d] = w.length ? w : null;
  });
  const treatments = readTable(SH.treat, ['id', 'nume', 'durata', 'pret', 'activ'])
    .filter((t) => String(t.activ).toLowerCase() !== 'nu')
    .map((t) => ({ id: t.id, name: t.nume, dur: Number(t.durata) || 50, price: Number(t.pret) || 0 }));
  return {
    hours, treatments,
    step: Number(kv.pas_minute) || 60, buffer: Number(kv.pauza_minute) || 0,
    leadHours: Number(kv.rezervare_minim_ore) || 2,
    evening: { from: cleanTime(kv.supliment_seara_de_la || '16:00'), add: Number(kv.supliment_seara_chf) || 0 },
    studio: { name: kv.studio_nume || 'Die Apfel', address: kv.studio_adresa || '', phone: kv.studio_telefon || '', therapist: kv.terapeut || '' },
    notifyEmail: kv.email_notificari || Session.getEffectiveUser().getEmail(),
    reminderHours: Number(kv.reminder_ore_inainte) || 24,
    calendarId: kv.calendar_id || 'primary',
    template: kv.text_reminder || '',
  };
}

function saveSettings(s) {
  const set = sheet(SH.set); const rows = readTable(SH.set, ['cheie', 'valoare', 'explicatie']);
  const put = (k, v) => { const r = rows.find((x) => x.cheie === k); if (r) set.getRange(r._row, 2).setValue(String(v)); else set.appendRow([k, String(v), '']); };
  if (s.hours) DAY_KEYS.forEach((k, d) => put(k, (s.hours[d] || []).map((w) => w[0] + '-' + w[1]).join(', ')));
  if (s.step) put('pas_minute', s.step);
  if (s.buffer !== undefined) put('pauza_minute', s.buffer);
  if (s.evening) { put('supliment_seara_de_la', s.evening.from); put('supliment_seara_chf', s.evening.add); }
  if (s.template !== undefined) put('text_reminder', s.template);
  if (s.studio) { if (s.studio.address) put('studio_adresa', s.studio.address); if (s.studio.phone) put('studio_telefon', s.studio.phone); }
  if (Array.isArray(s.treatments) && s.treatments.length) {
    const t = sheet(SH.treat); const n = t.getLastRow();
    if (n > 1) t.getRange(2, 1, n - 1, 5).clearContent();
    t.getRange(2, 1, s.treatments.length, 5).setValues(s.treatments.map((x) => [x.id, x.name, String(x.dur), String(x.price), 'da']));
  }
}

/* ---------------- data mapping ---------------- */
function apptOut(r) {
  return { id: r.id, clientId: r.client_id, date: cleanDate(r.data), start: cleanTime(r.ora), dur: Number(r.durata) || 60,
    treatmentId: r.tratament_id, price: Number(r.pret) || 0, status: r.status || 'confirmat', notes: r.note || '',
    remindedAt: r.reminder_trimis || null, source: r.sursa || '', gcalId: r.gcal_id || '' };
}
function clientOut(r) {
  return { id: r.id, name: r.nume, phone: r.telefon, email: r.email, notes: r.note, contra: r.contraindicatii, address: r.adresa, created: cleanDate(r.creat), source: r.sursa };
}
function exceptions() {
  const out = {};
  readTable(SH.exc, E_COLS).forEach((r) => {
    const d = cleanDate(r.data); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    const o = out[d] || (out[d] = { closed: false, blocked: [], extra: [] });
    if (r.tip === 'inchis_zi') o.closed = true;
    else if (r.tip === 'inchis_ora') o.blocked.push(cleanTime(r.ora));
    else if (r.tip === 'ora_extra') o.extra.push(cleanTime(r.ora));
  });
  return out;
}
function dump() {
  return { ok: true, settings: settings(), clients: readTable(SH.clients, C_COLS).map(clientOut),
    appts: readTable(SH.appts, A_COLS).map(apptOut), overrides: exceptions(), time: now() };
}

/* ---------------- availability ---------------- */
function dayStarts(ymd, S, ex) {
  const ov = ex[ymd] || { closed: false, blocked: [], extra: [] };
  if (ov.closed) return [];
  const set = {};
  (S.hours[dow(ymd)] || []).forEach((w) => { for (let m = toMin(w[0]); m <= toMin(w[1]); m += S.step) set[fromMin(m)] = 1; });
  ov.extra.forEach((x) => { set[x] = 1; });
  ov.blocked.forEach((x) => { delete set[x]; });
  return Object.keys(set).sort();
}
function priceFor(t, time, S) { return Number(t.price) + (S.evening.add && toMin(time) >= toMin(S.evening.from) ? S.evening.add : 0); }

function availability(from, days, treatmentId) {
  const key = ['av', from || '', days, treatmentId || ''].join('|');
  const cache = CacheService.getScriptCache(); const hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const res = availability_(from, days, treatmentId);
  try { cache.put(key, JSON.stringify(res), 120); remember_(key); } catch (x) { /* too big to cache */ }
  return res;
}
function remember_(key) { const c = CacheService.getScriptCache(); const k = JSON.parse(c.get('avkeys') || '[]'); if (k.indexOf(key) < 0) k.push(key); c.put('avkeys', JSON.stringify(k.slice(-200)), 600); }
function clearAvail_() { const c = CacheService.getScriptCache(); const k = JSON.parse(c.get('avkeys') || '[]'); if (k.length) c.removeAll(k); c.remove('avkeys'); }
function availability_(from, days, treatmentId) {
  const S = settings(); const ex = exceptions();
  const t = S.treatments.find((x) => x.id === treatmentId) || S.treatments[0];
  const appts = readTable(SH.appts, A_COLS).map(apptOut).filter((a) => ACTIVE.indexOf(a.status) >= 0);
  const start = /^\d{4}-\d{2}-\d{2}$/.test(from || '') && from > today() ? from : today();
  // earliest bookable moment as a local 'yyyy-MM-dd HH:mm' string: plain string comparison, no date parsing per slot
  const earliest = Utilities.formatDate(new Date(Date.now() + S.leadHours * 3600000), TZ, 'yyyy-MM-dd HH:mm');
  const out = [];
  for (let i = 0; i < Math.min(days, 60); i++) {
    const d = addDays(start, i);
    const busy = appts.filter((a) => a.date === d);
    const slots = dayStarts(d, S, ex).filter((tm) => {
      const s = toMin(tm); const e = s + t.dur;
      if (d + ' ' + tm < earliest) return false;
      return !busy.some((a) => s < toMin(a.start) + a.dur + S.buffer && toMin(a.start) < e + S.buffer);
    }).map((tm) => ({ time: tm, price: priceFor(t, tm, S), evening: S.evening.add > 0 && toMin(tm) >= toMin(S.evening.from) }));
    out.push({ date: d, slots });
  }
  return { ok: true, treatment: t, treatments: S.treatments, evening: S.evening, days: out };
}

/* ---------------- public booking ---------------- */
function book(b) {
  if (b.website) return { ok: true, id: 'x' }; // honeypot filled = bot; pretend success
  const name = String(b.name || '').trim().slice(0, 80); const phone = String(b.phone || '').trim().slice(0, 30);
  const email = String(b.email || '').trim().toLowerCase().slice(0, 120); const note = String(b.note || '').trim().slice(0, 600);
  if (!name || (!phone && !email)) return { ok: false, error: 'Bitte Name und Telefon oder E-Mail angeben.' };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Bitte eine gültige E-Mail-Adresse angeben.' };
  const health = healthText_(b);
  if (b.firstVisit && !health) return { ok: false, error: 'Bitte füllen Sie den Gesundheitsfragebogen aus und bestätigen Sie die Einwilligung.' };
  const date = cleanDate(b.date); const time = cleanTime(b.time);
  const av = availability_(date, 1, b.treatmentId);
  const day = av.days[0];
  if (!day || day.date !== date || !day.slots.some((s) => s.time === time)) return { ok: false, error: 'Dieser Termin ist leider nicht mehr frei. Bitte wählen Sie eine andere Zeit.' };
  const S = settings(); const t = av.treatment;
  // find or create client (by e-mail, then phone)
  const norm = (p) => String(p || '').replace(/[^\d]/g, '').replace(/^00/, '').replace(/^0/, '41');
  const clients = readTable(SH.clients, C_COLS);
  let c = clients.find((x) => email && String(x.email).toLowerCase() === email) || clients.find((x) => phone && x.telefon && norm(x.telefon) === norm(phone));
  if (!c) {
    c = { id: uid('c'), nume: name, telefon: phone, email: email, note: '', contraindicatii: health || '', adresa: '', creat: today(), sursa: 'Online' };
    writeRow(SH.clients, C_COLS, c);
  } else {
    let changed = false;
    if (!c.email && email) { c.email = email; changed = true; }
    if (!c.telefon && phone) { c.telefon = phone; changed = true; }
    if (health) { c.contraindicatii = health + (c.contraindicatii ? '\n' + c.contraindicatii : ''); changed = true; }
    if (changed) writeRow(SH.clients, C_COLS, c, c._row);
  }
  const a = { id: uid('w'), client_id: c.id, data: date, ora: time, durata: t.dur, tratament_id: t.id, tratament: t.name,
    pret: priceFor(t, time, S), status: 'confirmat', status_bookly: '', note: note, reminder_trimis: '', creat: now(), sursa: 'Online', gcal_id: '' };
  a.gcal_id = syncEvent(a, c, S);
  writeRow(SH.appts, A_COLS, a);
  const when = germanDate(date) + ', ' + time + ' Uhr';
  if (email) {
    try {
      MailApp.sendEmail({ to: email, name: S.studio.name, replyTo: S.notifyEmail,
        subject: 'Ihr Termin bei ' + S.studio.name + ' – ' + when,
        body: 'Guten Tag ' + name.split(' ')[0] + '\n\nVielen Dank für Ihre Buchung:\n' + t.name + ' (' + t.dur + ' Min.)\n' + when +
          '\nPreis: CHF ' + a.pret + '\n\n' + S.studio.name + ', ' + S.studio.address +
          '\n\nFalls Sie verhindert sind, melden Sie sich bitte bis 24 Stunden vorher unter ' + S.studio.phone + '.\n\nHerzliche Grüsse\n' + S.studio.therapist });
    } catch (x) { /* quota or bad address: booking still stands */ }
  }
  try {
    MailApp.sendEmail(S.notifyEmail, 'Neue Online-Buchung: ' + name + ' – ' + when,
      'Kunde: ' + name + '\nTelefon: ' + (phone || '-') + '\nE-Mail: ' + (email || '-') + '\nBehandlung: ' + t.name + ' (' + t.dur + ' Min.)\nTermin: ' + when +
      '\nPreis: CHF ' + a.pret + '\nNotiz: ' + (note || '-') +
      (b.firstVisit ? '\n\nNeukunde – Gesundheitsfragebogen ausgefüllt' + (/KEINE/.test(health) ? ' (keine Angaben).' : '. ACHTUNG: Hinweise vorhanden – Details in der App beim Kunden.') : ''));
  } catch (x) { /* ignore */ }
  return { ok: true, id: a.id, when: when, treatment: t.name, price: a.pret };
}

// Health questionnaire (only with explicit consent) -> one line for the client's "contraindicatii" field
function healthText_(b) {
  const h = b && b.health;
  if (!b.firstVisit || !h || h.consent !== true) return '';
  const clip = (x, n) => String(x || '').replace(/[\r\n]+/g, ' ').trim().slice(0, n);
  const parts = [];
  if (Array.isArray(h.answers)) {               // full questionnaire: [{k, s(short label), a, d(detail)}]
    if (h.answers.length < 15) return '';
    h.answers.slice(0, 30).forEach((x) => {
      const k = clip(x.k, 20); const a = clip(x.a, 10); const label = clip(x.s, 40); const d = clip(x.d, 160);
      const flag = k === 'gesund' ? a === 'nein' : k === 'bp' ? (a === 'hoch' || a === 'tief') : a === 'ja';
      if (!flag) return;
      parts.push(k === 'bp' ? 'Blutdruck ' + a : label + (d ? ': ' + d : ''));
    });
    if (!parts.length) parts.push('KEINE Kontraindikationen angegeben');
  } else {                                      // older short form
    const items = (Array.isArray(h.items) ? h.items : []).map((x) => clip(x, 90)).filter(Boolean).slice(0, 12);
    if (items.length) parts.push(items.join('; '));
    if (clip(h.allergy, 200)) parts.push('Allergien: ' + clip(h.allergy, 200));
    if (clip(h.other, 300)) parts.push('Hinweise: ' + clip(h.other, 300));
    if (!parts.length) { if (!h.none) return ''; parts.push('KEINE Kontraindikationen angegeben'); }
  }
  return 'Fragebogen ' + Utilities.formatDate(new Date(), TZ, 'dd.MM.yyyy') + ' (online, Einwilligung erteilt): ' + parts.join(' | ');
}

/* ---------------- admin writes ---------------- */
function findRow(name, cols, id) { return readTable(name, cols).find((r) => r.id === id); }

function saveAppt(x) {
  if (!x || !x.date || !x.start) throw new Error('missing date/time');
  const S = settings(); const t = S.treatments.find((y) => y.id === x.treatmentId) || {};
  const old = x.id ? findRow(SH.appts, A_COLS, x.id) : null;
  const a = { id: x.id || uid('a'), client_id: x.clientId, data: x.date, ora: x.start, durata: x.dur, tratament_id: x.treatmentId,
    tratament: t.name || (old && old.tratament) || '', pret: x.price, status: x.status || 'confirmat', status_bookly: old ? old.status_bookly : '',
    note: x.notes || '', reminder_trimis: x.remindedAt || '', creat: old ? old.creat : now(), sursa: old ? old.sursa : 'Aplicatie', gcal_id: old ? old.gcal_id : '' };
  const c = findRow(SH.clients, C_COLS, a.client_id) || {};
  a.gcal_id = syncEvent(a, c, S);
  writeRow(SH.appts, A_COLS, a, old ? old._row : null);
  return apptOut(a);
}
function deleteAppt(id) {
  const r = findRow(SH.appts, A_COLS, id); if (!r) return;
  removeEvent(r.gcal_id, settings());
  sheet(SH.appts).deleteRow(r._row);
}
function saveClient(x) {
  const old = x.id ? findRow(SH.clients, C_COLS, x.id) : null;
  const c = { id: x.id || uid('c'), nume: x.name, telefon: x.phone || '', email: x.email || '', note: x.notes || '', contraindicatii: x.contra || '',
    adresa: x.address || (old && old.adresa) || '', creat: old ? old.creat : today(), sursa: old ? old.sursa : 'Aplicatie' };
  writeRow(SH.clients, C_COLS, c, old ? old._row : null);
  return clientOut(c);
}
function deleteClient(id) {
  const S = settings();
  const rows = readTable(SH.appts, A_COLS).filter((a) => a.client_id === id).sort((a, b) => b._row - a._row);
  rows.forEach((a) => { removeEvent(a.gcal_id, S); sheet(SH.appts).deleteRow(a._row); });
  const r = findRow(SH.clients, C_COLS, id); if (r) sheet(SH.clients).deleteRow(r._row);
}
function setException(date, ov) {
  const d = cleanDate(date); const s = sheet(SH.exc);
  readTable(SH.exc, E_COLS).filter((r) => cleanDate(r.data) === d).sort((a, b) => b._row - a._row).forEach((r) => s.deleteRow(r._row));
  if (ov.closed) writeRow(SH.exc, E_COLS, { data: d, tip: 'inchis_zi', ora: '', nota: 'din aplicatie' });
  (ov.blocked || []).forEach((t) => writeRow(SH.exc, E_COLS, { data: d, tip: 'inchis_ora', ora: t, nota: 'din aplicatie' }));
  (ov.extra || []).forEach((t) => writeRow(SH.exc, E_COLS, { data: d, tip: 'ora_extra', ora: t, nota: 'din aplicatie' }));
}

/* ---------------- Google Calendar ---------------- */
function cal(S) { return S.calendarId && S.calendarId !== 'primary' ? CalendarApp.getCalendarById(S.calendarId) : CalendarApp.getDefaultCalendar(); }
function syncEvent(a, c, S) {
  try {
    const calendar = cal(S); const active = ACTIVE.indexOf(a.status) >= 0;
    const startD = Utilities.parseDate(a.data + ' ' + cleanTime(a.ora), TZ, 'yyyy-MM-dd HH:mm');
    const endD = new Date(startD.getTime() + Number(a.durata || 60) * 60000);
    const title = (c.nume || 'Termin') + ' – ' + (a.tratament || 'Massage');
    const desc = 'Tel: ' + (c.telefon || '-') + (a.note ? '\nNotiz: ' + a.note : '') + '\n(Die Apfel)';
    let ev = a.gcal_id ? calendar.getEventById(a.gcal_id) : null;
    if (!active) { if (ev) ev.deleteEvent(); return ''; }
    if (startD.getTime() < Date.now() - 86400000 && !ev) return ''; // don't backfill the past
    if (ev) { ev.setTime(startD, endD); ev.setTitle(title); ev.setDescription(desc); return a.gcal_id; }
    ev = calendar.createEvent(title, startD, endD, { description: desc, location: S.studio.address });
    return ev.getId();
  } catch (x) { return a.gcal_id || ''; }
}
function removeEvent(id, S) { try { if (id) { const ev = cal(S).getEventById(id); if (ev) ev.deleteEvent(); } } catch (x) { /* gone */ } }

/* ---------------- reminders ---------------- */
function germanDate(ymd) {
  const D = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  const M = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const p = ymd.split('-').map(Number); return D[dow(ymd)] + ', ' + p[2] + '. ' + M[p[1] - 1] + ' ' + p[0];
}
function sendReminders() {
  const S = settings(); const clients = {};
  readTable(SH.clients, C_COLS).forEach((c) => { clients[c.id] = c; });
  const nowMs = Date.now(); const horizon = S.reminderHours * 3600000;
  readTable(SH.appts, A_COLS).forEach((r) => {
    if (r.status !== 'confirmat' || r.reminder_trimis) return;
    const c = clients[r.client_id]; if (!c || !c.email) return;
    const at = Utilities.parseDate(cleanDate(r.data) + ' ' + cleanTime(r.ora), TZ, 'yyyy-MM-dd HH:mm').getTime();
    if (at < nowMs || at - nowMs > horizon) return;
    const tpl = S.template || 'Guten Tag {vorname}\n\nWir freuen uns auf Sie: {behandlung} am {datum} um {zeit} Uhr.\n{studio}, {adresse}\n\nFalls Sie verhindert sind, melden Sie sich bitte unter {telefon}.\n\nHerzliche Grüsse\n{therapeutin}';
    const body = tpl.replace(/\{vorname\}/g, String(c.nume).split(' ')[0]).replace(/\{name\}/g, c.nume).replace(/\{behandlung\}/g, r.tratament || 'Ihre Behandlung')
      .replace(/\{datum\}/g, germanDate(cleanDate(r.data))).replace(/\{zeit\}/g, cleanTime(r.ora)).replace(/\{adresse\}/g, S.studio.address)
      .replace(/\{telefon\}/g, S.studio.phone).replace(/\{therapeutin\}/g, S.studio.therapist).replace(/\{studio\}/g, S.studio.name);
    try {
      MailApp.sendEmail({ to: c.email, name: S.studio.name, replyTo: S.notifyEmail, subject: 'Erinnerung: Ihr Termin bei ' + S.studio.name, body: body });
      sheet(SH.appts).getRange(r._row, A_COLS.indexOf('reminder_trimis') + 1).setValue('e-mail ' + now());
    } catch (x) { /* retry next hour */ }
  });
}

/* ---------------- one-time setup (run from the editor) ---------------- */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_TOKEN')) props.setProperty('ADMIN_TOKEN', Utilities.getUuid().replace(/-/g, ''));
  // keep dates, times and phones as plain text
  [[SH.appts, ['data', 'ora', 'creat', 'reminder_trimis'], A_COLS], [SH.clients, ['telefon', 'creat'], C_COLS], [SH.exc, ['data', 'ora'], E_COLS]].forEach(([n, cols, all]) => {
    const s = sheet(n); cols.forEach((c) => s.getRange(1, all.indexOf(c) + 1, s.getMaxRows(), 1).setNumberFormat('@'));
  });
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'sendReminders').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendReminders').timeBased().everyHours(1).create();
  CalendarApp.getDefaultCalendar(); // asks for calendar permission now
  Logger.log('ADMIN_TOKEN: ' + props.getProperty('ADMIN_TOKEN'));
  return props.getProperty('ADMIN_TOKEN');
}
