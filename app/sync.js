/* Die Apfel – sync between this phone and the Google Sheet (Apps Script web app).
   Every save() is compared with the last state the sheet confirmed; the differences go into a queue
   that is sent in order and kept on the phone while offline. Pulls replace local data with the sheet's. */
const SYNC_CFG = 'dieapfel.sync.v1';
const SYNC_Q = 'dieapfel.queue.v1';
const SYNC_SNAP = 'dieapfel.snap.v1';
const App = { get db() { return window.DieApfel.db; }, toast: (m) => window.DieApfel.toast(m), rawSave: () => window.DieApfel.rawSave(), render: () => window.DieApfel.render() };

const Sync = {
  cfg: (() => { try { return JSON.parse(localStorage.getItem(SYNC_CFG)) || {}; } catch (e) { return {}; } })(),
  queue: (() => { try { return JSON.parse(localStorage.getItem(SYNC_Q)) || []; } catch (e) { return []; } })(),
  snap: (() => { try { return JSON.parse(localStorage.getItem(SYNC_SNAP)) || null; } catch (e) { return null; } })(),
  busy: false, lastOk: null, lastErr: '',

  on() { return !!(this.cfg.url && this.cfg.token); },
  persist() {
    try {
      localStorage.setItem(SYNC_CFG, JSON.stringify(this.cfg));
      localStorage.setItem(SYNC_Q, JSON.stringify(this.queue));
      localStorage.setItem(SYNC_SNAP, JSON.stringify(this.snap));
    } catch (e) { /* storage full: queue stays in memory */ }
  },
  shape(d) {
    const by = (arr) => Object.fromEntries((arr || []).map((x) => [x.id, JSON.stringify(x)]));
    const s = d.settings || {};
    return { clients: by(d.clients), appts: by(d.appts),
      overrides: Object.fromEntries(Object.entries(d.overrides || {}).map(([k, v]) => [k, JSON.stringify(v)])),
      settings: JSON.stringify({ hours: s.hours, step: s.step, buffer: s.buffer, evening: s.evening, template: s.template, studio: s.studio, treatments: s.treatments }) };
  },
  setStatus() {
    let st = 'off', t = 'Doar pe telefon';
    if (this.on()) {
      if (this.queue.length) { st = navigator.onLine ? 'wait' : 'offline'; t = `${this.queue.length} modificări de trimis`; }
      else if (this.lastErr) { st = 'err'; t = this.lastErr; }
      else { st = 'ok'; t = this.lastOk ? `Sincronizat ${this.lastOk}` : 'Conectat la tabel'; }
    }
    ['syncDot', 'syncDot2'].forEach((i) => { const el = document.getElementById(i); if (el) { el.dataset.st = st; el.title = t; if (i === 'syncDot') el.setAttribute('aria-label', t); } });
    const s2 = document.getElementById('syncStatus'); if (s2) s2.textContent = t;
  },

  /* called from save(): queue what changed since the sheet's last confirmed state */
  track(d) {
    if (!this.on() || !this.snap) return;
    const now = this.shape(d); const old = this.snap; const ops = [];
    for (const [id, j] of Object.entries(now.clients)) if (old.clients[id] !== j) ops.push({ action: 'saveClient', client: JSON.parse(j) });
    for (const [id, j] of Object.entries(now.appts)) if (old.appts[id] !== j) ops.push({ action: 'saveAppt', appt: JSON.parse(j) });
    const delA = Object.keys(old.appts).filter((id) => !(id in now.appts));
    const delC = Object.keys(old.clients).filter((id) => !(id in now.clients));
    for (const [k, j] of Object.entries(now.overrides)) if (old.overrides[k] !== j) ops.push({ action: 'setException', date: k, ov: JSON.parse(j) });
    for (const k of Object.keys(old.overrides)) if (!(k in now.overrides)) ops.push({ action: 'setException', date: k, ov: {} });
    if (now.settings !== old.settings) ops.push({ action: 'saveSettings', settings: JSON.parse(now.settings) });
    // a wipe or a restore must never empty the sheet: bulk deletions stay on the phone only
    if (delA.length + delC.length > 3) {
      App.toast('Ștergerile în masă nu se trimit în tabel. Datele din tabel rămân.');
    } else {
      delA.forEach((id) => ops.push({ action: 'deleteAppt', id }));
      delC.forEach((id) => ops.push({ action: 'deleteClient', id }));
    }
    this.snap = now;
    if (ops.length) { this.queue.push(...ops); this.persist(); this.flush(); }
    else this.persist();
  },

  async post(body) {
    const r = await fetch(this.cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...body, token: this.cfg.token }) });
    return r.json();
  },
  async flush() {
    if (!this.on() || this.busy) return; this.busy = true;
    try {
      while (this.queue.length) {
        if (!navigator.onLine) break;
        let res;
        try { res = await this.post(this.queue[0]); } catch (e) { this.lastErr = 'Fără conexiune – se trimite mai târziu'; break; }
        if (res && res.ok === false && /token/i.test(res.error || '')) { this.lastErr = 'Cheia de acces nu e corectă'; break; }
        if (res && res.ok === false) App.toast('Tabelul a refuzat o modificare: ' + res.error);
        // the sheet answers with the Google Calendar id it kept: store it without re-queuing
        if (res && res.appt && App.db) { const a = App.db.appts.find((x) => x.id === res.appt.id); if (a && res.appt.gcalId) { a.gcalId = res.appt.gcalId; this.snap.appts[a.id] = JSON.stringify(a); App.rawSave(); } }
        this.queue.shift(); this.lastErr = ''; this.lastOk = new Date().toTimeString().slice(0, 5); this.persist();
      }
    } finally { this.busy = false; this.setStatus(); }
  },

  /* replace phone data with the sheet's (only when nothing is waiting to be sent) */
  async pull(quiet) {
    if (!this.on()) return false;
    await this.flush();
    if (this.queue.length) { this.setStatus(); return false; }
    try {
      const r = await fetch(`${this.cfg.url}?action=dump&token=${encodeURIComponent(this.cfg.token)}`);
      const d = await r.json();
      if (!d.ok) { this.lastErr = /token/i.test(d.error || '') ? 'Cheia de acces nu e corectă' : d.error; this.setStatus(); if (!quiet) App.toast(this.lastErr); return false; }
      const s = d.settings || {};
      App.db.clients = d.clients || []; App.db.appts = d.appts || []; App.db.overrides = d.overrides || {}; App.db.demo = false;
      Object.assign(App.db.settings, { hours: s.hours, step: s.step, buffer: s.buffer, evening: s.evening, studio: { ...App.db.settings.studio, ...s.studio } });
      if (s.treatments && s.treatments.length) App.db.settings.treatments = s.treatments;
      if (s.template) App.db.settings.template = s.template;
      this.snap = this.shape(App.db); this.lastErr = ''; this.lastOk = new Date().toTimeString().slice(0, 5);
      App.rawSave(); this.persist(); this.setStatus();
      App.render();
      return true;
    } catch (e) { this.lastErr = 'Fără conexiune'; this.setStatus(); if (!quiet) App.toast('Nu ajung la tabel. Verifică internetul.'); return false; }
  },

  async connect(url, token) {
    this.cfg = { url: url.trim(), token: token.trim() }; this.queue = []; this.snap = null; this.persist();
    const ok = await this.pull(false);
    if (!ok) { App.toast('Conectarea nu a reușit. Verifică adresa și cheia.'); return false; }
    App.toast(`Conectat: ${App.db.clients.length} clienți, ${App.db.appts.length} programări.`); return true;
  },
  disconnect() { this.cfg = {}; this.queue = []; this.snap = null; this.lastErr = ''; this.persist(); this.setStatus(); },
};

window.addEventListener('online', () => Sync.flush());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Sync.pull(true); });
setInterval(() => { if (document.visibilityState === 'visible') Sync.pull(true); }, 5 * 60 * 1000);
