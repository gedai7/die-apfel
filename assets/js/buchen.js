/* Die Apfel – online booking. Reads free times from the Google Sheet backend (Apps Script web app)
   and books a slot. Without a configured address, or if the backend cannot be reached, it shows the phone number. */
(function () {
  'use strict';
  var API = (window.DIEAPFEL_API || '').trim();
  var root = document.getElementById('booking');
  if (!root) return;
  var TREAT = [
    { id: 't1', name: 'Faszienmassage', dur: 75, price: 175 },
    { id: 't2', name: 'Klassische Massage', dur: 50, price: 130 },
    { id: 't3', name: 'Klassische Massage 75', dur: 75, price: 175 },
    { id: 't4', name: 'Lymphdrainage', dur: 50, price: 120 },
    { id: 't5', name: 'Fussreflexzonen', dur: 50, price: 130 },
    { id: 't6', name: 'Flimser Alpenkräuter-Stempelmassage', dur: 50, price: 150 },
    { id: 't7', name: 'Himalaya-Salzstein', dur: 75, price: 150 },
    { id: 't8', name: 'Kerzen-Aromaöl', dur: 50, price: 140 }
  ];
  var HQ = [
    ['schwanger', 'Ich bin schwanger'],
    ['herz', 'Herz-Kreislauf-Erkrankung oder hoher Blutdruck'],
    ['thrombose', 'Thrombose, Venenentzündung oder starke Krampfadern'],
    ['op', 'Operation, Verletzung oder Knochenbruch in den letzten 6 Monaten'],
    ['infekt', 'Fieber, akute Entzündung oder Infekt'],
    ['haut', 'Hauterkrankung, offene Wunden oder Sonnenbrand'],
    ['blut', 'Ich nehme blutverdünnende Medikamente'],
    ['krebs', 'Krebserkrankung (aktuell oder in Behandlung)'],
    ['diabetes', 'Diabetes'],
    ['allergie', 'Allergien (z. B. auf Öle, Nüsse, Duftstoffe, Kräuter)'],
    ['keine', 'Nichts davon trifft auf mich zu']
  ];
  var CALL_FIRST = ['schwanger', 'thrombose', 'infekt', 'krebs', 'herz'];
  var D = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  var DL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  var M = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
  var st = { t: 't2', days: [], date: '', time: '', price: 0 };
  // a treatment page links here as index.html?t=t1#buchen
  var qt = (location.search.match(/[?&]t=(t\d+)/) || [])[1];
  if (qt && TREAT.some(function (x) { return x.id === qt; })) st.t = qt;
  var $ = function (s) { return root.querySelector(s); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pd = function (s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  var longDate = function (s) { var d = pd(s); return DL[d.getDay()] + ', ' + d.getDate() + '. ' + M[d.getMonth()]; };

  function fallback(msg) {
    root.innerHTML = '<div class="bk-note">' + (msg || 'Die Online-Buchung ist gerade nicht erreichbar.') +
      ' Bitte rufen Sie an oder schreiben Sie eine Nachricht: <a href="tel:+41762578282">+41 76 257 82 82</a>.</div>';
  }
  function get(params) {
    var q = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    return fetch(API + '?' + q).then(function (r) { return r.json(); });
  }

  function shell() {
    root.innerHTML =
      '<div class="bk-step"><label class="bk-l" for="bkT">1 · Behandlung</label><select id="bkT" class="bk-in">' +
      TREAT.map(function (t) { return '<option value="' + t.id + '"' + (t.id === st.t ? ' selected' : '') + '>' + esc(t.name) + ' · ' + t.dur + ' Min. · CHF ' + t.price + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="bk-step"><div class="bk-l">2 · Tag</div><div class="bk-days" id="bkDays" role="listbox" aria-label="Tag wählen"><div class="bk-wait">Freie Termine werden geladen …</div></div></div>' +
      '<div class="bk-step" id="bkTimesWrap" hidden><div class="bk-l">3 · Uhrzeit</div><div class="bk-times" id="bkTimes"></div>' +
      '<div class="bk-hint">12–15 Uhr Early Booking · ab 16 Uhr +CHF 20</div></div>' +
      '<form class="bk-step" id="bkForm" hidden novalidate><div class="bk-l">4 · Ihre Angaben</div><div class="bk-sum" id="bkSum"></div>' +
      '<div class="bk-grid"><label>Vor- und Nachname<input class="bk-in" name="name" autocomplete="name" required></label>' +
      '<label>Telefon<input class="bk-in" name="phone" type="tel" autocomplete="tel" inputmode="tel"></label>' +
      '<label>E-Mail (für die Bestätigung)<input class="bk-in" name="email" type="email" autocomplete="email"></label>' +
      '<label>Notiz (optional)<input class="bk-in" name="note" maxlength="600" placeholder="z. B. Beschwerden, Wünsche"></label></div>' +
      '<fieldset class="bk-first"><legend class="bk-l">5 · Waren Sie schon bei Die Apfel?</legend>' +
      '<label class="bk-radio"><input type="radio" name="first" value="nein"> Ja, ich war schon da</label>' +
      '<label class="bk-radio"><input type="radio" name="first" value="ja"> Nein, es ist mein erster Termin</label></fieldset>' +
      '<fieldset class="bk-health" id="bkHealth" hidden><legend class="bk-l">Gesundheitsfragebogen</legend>' +
      '<p class="bk-small">Damit Daniela die Behandlung sicher auf Sie abstimmen kann. Bitte alles ankreuzen, was zutrifft.</p>' +
      '<div class="bk-checks">' + HQ.map(function (q) {
        return '<label class="bk-cb"><input type="checkbox" name="hq" value="' + q[0] + '"> <span>' + esc(q[1]) + '</span></label>';
      }).join('') + '</div>' +
      '<label class="bk-allergy" id="bkAllergy" hidden>Welche Allergien?<input class="bk-in" name="allergy" maxlength="200" placeholder="z. B. Nüsse, Lavendel, Latex"></label>' +
      '<label>Weitere Beschwerden oder Hinweise (optional)<input class="bk-in" name="other" maxlength="300" placeholder="z. B. Rückenschmerzen, Knieprothese"></label>' +
      '<div class="bk-warn" id="bkWarn" hidden>Danke für den Hinweis. Daniela meldet sich vor dem Termin kurz bei Ihnen, um die passende Behandlung zu besprechen.</div>' +
      '<label class="bk-cb bk-consent"><input type="checkbox" name="consent"> <span>Ich willige ein, dass meine Gesundheitsangaben gespeichert und ausschliesslich von Daniela Pipos zur Planung meiner Behandlung verwendet werden. Meine Angaben sind vollständig; Änderungen teile ich vor der Behandlung mit. Die Einwilligung kann ich jederzeit widerrufen (<a href="datenschutz.html" target="_blank">Datenschutz</a>).</span></label>' +
      '</fieldset>' +
      '<label class="bk-hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>' +
      '<div class="bk-msg" id="bkMsg" role="alert"></div>' +
      '<button type="submit" class="btn-gold bk-btn" id="bkGo">Termin verbindlich buchen</button>' +
      '<p class="bk-small">Kostenlose Absage bis 24 Stunden vorher. Ihre Angaben werden nur für Ihren Termin verwendet.</p></form>';
    $('#bkT').onchange = function () { st.t = this.value; st.date = ''; st.time = ''; load(); };
    $('#bkForm').onsubmit = submit;
    $('#bkForm').addEventListener('change', function (e) {
      var f = $('#bkForm');
      if (e.target.name === 'first') $('#bkHealth').hidden = e.target.value !== 'ja';
      if (e.target.name === 'hq') {
        var boxes = Array.prototype.slice.call(f.querySelectorAll('input[name=hq]'));
        if (e.target.value === 'keine' && e.target.checked) boxes.forEach(function (b) { if (b.value !== 'keine') b.checked = false; });
        if (e.target.value !== 'keine' && e.target.checked) boxes.forEach(function (b) { if (b.value === 'keine') b.checked = false; });
        var on = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
        $('#bkAllergy').hidden = on.indexOf('allergie') < 0;
        $('#bkWarn').hidden = !on.some(function (v) { return CALL_FIRST.indexOf(v) >= 0; });
      }
    });
  }

  function load() {
    $('#bkDays').innerHTML = '<div class="bk-wait">Freie Termine werden geladen …</div>';
    $('#bkTimesWrap').hidden = true; $('#bkForm').hidden = true;
    get({ action: 'availability', days: 28, treatment: st.t }).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.error) || 'error');
      if (r.treatments && r.treatments.length) TREAT = r.treatments;
      st.days = r.days.filter(function (d) { return d.slots.length; });
      if (!st.days.length) { $('#bkDays').innerHTML = '<div class="bk-wait">In den nächsten vier Wochen ist leider nichts mehr frei. Bitte rufen Sie an: <a href="tel:+41762578282">+41 76 257 82 82</a>.</div>'; return; }
      if (!st.days.some(function (d) { return d.date === st.date; })) st.date = st.days[0].date;
      days();
    }).catch(function () { fallback(); });
  }
  function days() {
    $('#bkDays').innerHTML = st.days.map(function (d) {
      var x = pd(d.date);
      return '<button type="button" role="option" class="bk-day' + (d.date === st.date ? ' on' : '') + '" aria-selected="' + (d.date === st.date) + '" data-d="' + d.date + '">' +
        '<span>' + D[x.getDay()] + '</span><strong>' + x.getDate() + '</strong><span>' + M[x.getMonth()] + '</span></button>';
    }).join('');
    $('#bkDays').onclick = function (e) { var b = e.target.closest('[data-d]'); if (!b) return; st.date = b.dataset.d; st.time = ''; days(); };
    times();
  }
  function times() {
    var d = st.days.filter(function (x) { return x.date === st.date; })[0];
    $('#bkTimesWrap').hidden = !d;
    if (!d) return;
    $('#bkTimes').innerHTML = d.slots.map(function (s) {
      return '<button type="button" class="bk-time' + (s.time === st.time ? ' on' : '') + (s.evening ? ' eve' : '') + '" data-t="' + s.time + '" data-p="' + s.price + '">' +
        '<strong>' + s.time + '</strong><span>CHF ' + s.price + '</span></button>';
    }).join('');
    $('#bkTimes').onclick = function (e) {
      var b = e.target.closest('[data-t]'); if (!b) return;
      st.time = b.dataset.t; st.price = Number(b.dataset.p); times(); form();
      $('#bkForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    form();
  }
  function form() {
    var f = $('#bkForm'); f.hidden = !st.time; if (!st.time) return;
    var t = TREAT.filter(function (x) { return x.id === st.t; })[0] || {};
    $('#bkSum').innerHTML = '<strong>' + esc(t.name) + '</strong> · ' + t.dur + ' Min.<br>' + longDate(st.date) + ', ' + st.time + ' Uhr · <strong class="gold-t">CHF ' + st.price + '</strong>';
  }
  function submit(e) {
    e.preventDefault();
    var f = e.target; var msg = $('#bkMsg');
    var v = function (n) { return f.elements[n].value.trim(); };
    if (!v('name')) { msg.textContent = 'Bitte geben Sie Ihren Namen an.'; f.elements.name.focus(); return; }
    if (!v('phone') && !v('email')) { msg.textContent = 'Bitte Telefon oder E-Mail angeben, damit Daniela Sie erreichen kann.'; f.elements.phone.focus(); return; }
    if (v('email') && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) { msg.textContent = 'Bitte eine gültige E-Mail-Adresse angeben.'; f.elements.email.focus(); return; }
    var first = f.querySelector('input[name=first]:checked');
    if (!first) { msg.textContent = 'Bitte angeben, ob Sie schon bei Die Apfel waren.'; f.querySelector('input[name=first]').focus(); return; }
    var health = null;
    if (first.value === 'ja') {
      var on = Array.prototype.slice.call(f.querySelectorAll('input[name=hq]:checked')).map(function (b) { return b.value; });
      if (!on.length) { msg.textContent = 'Bitte füllen Sie den Gesundheitsfragebogen aus (oder «Nichts davon trifft zu»).'; f.querySelector('input[name=hq]').focus(); return; }
      if (!f.elements.consent.checked) { msg.textContent = 'Bitte bestätigen Sie die Einwilligung zum Fragebogen.'; f.elements.consent.focus(); return; }
      health = { items: on.filter(function (x) { return x !== 'keine'; }).map(function (x) { return HQ.filter(function (q) { return q[0] === x; })[0][1]; }),
        none: on.indexOf('keine') >= 0, allergy: v('allergy'), other: v('other'), consent: true };
    }
    msg.textContent = ''; var go = $('#bkGo'); go.disabled = true; go.textContent = 'Wird gebucht …';
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'book', treatmentId: st.t, date: st.date, time: st.time, name: v('name'), phone: v('phone'), email: v('email'), note: v('note'), website: v('website'), firstVisit: first.value === 'ja', health: health }) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!r.ok) { msg.textContent = r.error || 'Das hat nicht geklappt.'; go.disabled = false; go.textContent = 'Termin verbindlich buchen'; if (/nicht mehr frei/.test(r.error || '')) { st.time = ''; load(); } return; }
        root.innerHTML = '<div class="bk-done"><div class="bk-check" aria-hidden="true">✓</div><h3>Vielen Dank – Ihr Termin ist gebucht.</h3>' +
          '<p><strong>' + esc(r.treatment) + '</strong><br>' + esc(r.when) + ' · CHF ' + esc(r.price) + '</p>' +
          '<p>' + (v('email') ? 'Eine Bestätigung ist unterwegs an ' + esc(v('email')) + '. ' : '') + 'Falls Sie verhindert sind, rufen Sie bitte an: <a href="tel:+41762578282">+41 76 257 82 82</a>.</p>' +
          '<p>Die Apfel, Via Surpunt 9a, 7018 Flims · <a href="https://maps.app.goo.gl/38zQhLts6aLVzD2X7" target="_blank" rel="noopener">Route</a></p></div>';
        root.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })
      .catch(function () { msg.innerHTML = 'Keine Verbindung. Bitte versuchen Sie es nochmals oder rufen Sie an: <a href="tel:+41762578282">+41 76 257 82 82</a>.'; go.disabled = false; go.textContent = 'Termin verbindlich buchen'; });
  }

  // "Termin buchen" on a treatment card picks that treatment
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-treat]'); if (!a || !API) return;
    var sel = document.getElementById('bkT'); if (!sel || st.t === a.dataset.treat) return;
    st.t = a.dataset.treat; sel.value = st.t; st.date = ''; st.time = ''; load();
  });
  if (!API) { fallback('Die Online-Buchung wird gerade eingerichtet.'); return; }
  shell(); load();
})();
