(function () {
  'use strict';

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (html != null) { e.innerHTML = html; }
    return e;
  }
  var NS = 'http://www.w3.org/2000/svg';

  var PASS = 70;
  var screens = $$('.screen');
  var TOTAL = screens.length;
  screens.forEach(function (s, i) {
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    s.setAttribute('data-num', p2(i + 1) + ' / ' + p2(screens.length));
  });

  var state = { cur: 0, max: 0, done: {}, passed: false, score: null };

  /* ---------- SCORM / bookmark ---------- */
  function saveState() {
    if (!SCORM.isConnected()) { return; }
    var data = { c: state.cur, m: state.max, d: state.done, p: state.passed ? 1 : 0, s: state.score };
    SCORM.set('cmi.core.lesson_location', String(state.cur));
    SCORM.set('cmi.suspend_data', JSON.stringify(data));
    SCORM.commit();
  }
  function loadState() {
    var raw = SCORM.get('cmi.suspend_data');
    if (!raw) { return; }
    try {
      var d = JSON.parse(raw);
      state.cur = Math.min(Math.max(+d.c || 0, 0), TOTAL - 1);
      state.max = Math.min(Math.max(+d.m || 0, 0), TOTAL - 1);
      state.done = d.d || {};
      state.passed = !!d.p;
      state.score = (d.s == null) ? null : d.s;
    } catch (e) { /* ignore */ }
  }

  /* ---------- navigation ---------- */
  var btnNext = $('#btnNext'), btnBack = $('#btnBack'), gateHint = $('#gateHint');
  var GATE_TEXT = {
    clock: 'Φτάστε στο 4/4 του δείκτη ισορροπίας για να συνεχίσετε.',
    cards: 'Γυρίστε και τις 5 κάρτες για να συνεχίσετε.',
    myth: 'Απαντήστε και στους 5 ισχυρισμούς για να συνεχίσετε.',
    scenario: 'Ολοκληρώστε το σενάριο για να συνεχίσετε.',
    quiz: 'Ολοκληρώστε το κουίζ με επιτυχία (τουλάχιστον ' + PASS + '%) για να συνεχίσετε.'
  };

  function gateOf(i) { return screens[i].getAttribute('data-gate'); }
  function isGateOpen(i) { var g = gateOf(i); return !g || !!state.done[g]; }

  function refreshNav() {
    btnBack.style.visibility = state.cur === 0 ? 'hidden' : 'visible';
    var last = state.cur === TOTAL - 1;
    btnNext.style.visibility = last ? 'hidden' : 'visible';
    var open = isGateOpen(state.cur);
    btnNext.disabled = !open;
    gateHint.textContent = open ? '' : (GATE_TEXT[gateOf(state.cur)] || '');
    $('#btnHome').classList.toggle('hidden', state.cur === 0);
    $('#stepLabel').textContent = (state.cur + 1) + ' / ' + TOTAL;
    var pct = Math.round((state.max / (TOTAL - 1)) * 100);
    $('#progressBar').style.width = pct + '%';
    $('#progress').setAttribute('aria-valuenow', pct);
  }

  function show(i, back) {
    state.cur = i;
    if (i > state.max) { state.max = i; }
    screens.forEach(function (s, idx) {
      s.classList.toggle('active', idx === i);
      s.classList.toggle('back', !!back && idx === i);
    });
    refreshNav();
    window.scrollTo(0, 0);
    var h = $('h1, h2', screens[i]);
    if (h) { try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); } }
    if (i === TOTAL - 1) { onSummary(); }
    saveState();
  }

  function openGate(key) {
    if (state.done[key]) { return; }
    state.done[key] = true;
    refreshNav();
    saveState();
  }

  btnNext.addEventListener('click', function () {
    if (state.cur < TOTAL - 1 && isGateOpen(state.cur)) { show(state.cur + 1); }
  });
  btnBack.addEventListener('click', function () {
    if (state.cur > 0) { show(state.cur - 1, true); }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action]');
    if (!t || t === btnNext || t === btnBack) { return; }
    if (t.getAttribute('data-action') === 'next') { show(Math.min(state.cur + 1, TOTAL - 1)); }
  });
  $('#btnHome').addEventListener('click', function () { show(0, true); });
  /* όταν το κουμπί είναι απενεργοποιημένο, τονίζουμε το μήνυμα */
  btnNext.parentNode.addEventListener('click', function (e) {
    if (e.target === gateHint && btnNext.disabled) {
      gateHint.classList.remove('show'); void gateHint.offsetWidth; gateHint.classList.add('show');
    }
  });

  /* ---------- hero ticks ---------- */
  (function () {
    var g = $('.ch-ticks');
    if (!g) { return; }
    for (var i = 0; i < 12; i++) {
      var a = i * 30 * Math.PI / 180;
      var l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', 130 + Math.sin(a) * 82);
      l.setAttribute('y1', 130 - Math.cos(a) * 82);
      l.setAttribute('x2', 130 + Math.sin(a) * 92);
      l.setAttribute('y2', 130 - Math.cos(a) * 92);
      g.appendChild(l);
    }
  })();

  /* =====================================================
     2. ΡΟΛΟΪ ΤΗΣ ΗΜΕΡΑΣ
     ===================================================== */
  var ACT = [
    { id: 'sleep', label: 'Ύπνος', icon: '', color: '#8fb3e6' },
    { id: 'school', label: 'Σχολείο & μετακινήσεις', icon: '', color: '#7fcdb2' },
    { id: 'study', label: 'Μελέτη & δραστηριότητες', icon: '', color: '#f3cf6a' },
    { id: 'play', label: 'Παιχνίδι & κίνηση έξω', icon: '', color: '#a8d98a' },
    { id: 'family', label: 'Οικογένεια & γεύματα', icon: '', color: '#f1a9c0' },
    { id: 'screen', label: 'Οθόνη ψυχαγωγίας', icon: '', color: '#f4a58a' }
  ];
  var PROFILES = {
    '3-5': {
      def: { sleep: 10, school: 5, study: 0, play: 3, family: 3, screen: 3 },
      ideal: { sleep: 11, school: 5, study: 0, play: 4, family: 3, screen: 1 },
      sleep: [10, 13], screenMax: 1, playMin: 3, familyMin: 2
    },
    '6-11': {
      def: { sleep: 9, school: 6, study: 1, play: 2, family: 2, screen: 4 },
      ideal: { sleep: 10, school: 6, study: 1, play: 2, family: 3, screen: 2 },
      sleep: [9, 12], screenMax: 2, playMin: 1, familyMin: 2
    },
    '12-17': {
      def: { sleep: 7, school: 7, study: 2, play: 1, family: 2, screen: 5 },
      ideal: { sleep: 8, school: 7, study: 2, play: 2, family: 3, screen: 2 },
      sleep: [8, 10], screenMax: 3, playMin: 1, familyMin: 2
    }
  };
  var C = 2 * Math.PI * 70;
  var age = '6-11';
  var alloc = {};
  var segEls = {};

  var rowsBox = $('#clockRows'), checksBox = $('#clockChecks');

  function buildClock() {
    rowsBox.innerHTML = '';
    var segBox = $('#donutSegs');
    ACT.forEach(function (a) {
      var row = el('div', 'row');
      row.innerHTML =
        '<div class="row-ico" aria-hidden="true"><i style="background:' + a.color + '"></i></div>' +
        '<div class="row-main"><div class="row-label"><span>' + a.label + '</span></div>' +
        '<div class="row-bar"><i style="background:' + a.color + '"></i></div></div>' +
        '<div class="stepper">' +
        '<button type="button" data-act="' + a.id + '" data-d="-1" aria-label="Λιγότερες ώρες: ' + a.label + '">−</button>' +
        '<span class="val" data-val="' + a.id + '" aria-live="polite">0</span>' +
        '<button type="button" data-act="' + a.id + '" data-d="1" aria-label="Περισσότερες ώρες: ' + a.label + '">+</button></div>';
      rowsBox.appendChild(row);
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('class', 'seg');
      c.setAttribute('cx', 100); c.setAttribute('cy', 100); c.setAttribute('r', 70);
      c.style.stroke = a.color;
      c.style.strokeDasharray = '0 ' + C;
      segBox.appendChild(c);
      segEls[a.id] = c;
    });
  }

  function usedHours() {
    return ACT.reduce(function (s, a) { return s + alloc[a.id]; }, 0);
  }

  function renderClock(bumpId) {
    var P = PROFILES[age];
    var free = 24 - usedHours();
    var cum = 0;
    ACT.forEach(function (a) {
      var v = alloc[a.id];
      var len = v / 24 * C;
      var c = segEls[a.id];
      c.style.strokeDasharray = len + ' ' + (C - len);
      c.style.strokeDashoffset = -(cum / 24 * C);
      cum += v;
      var vEl = $('[data-val="' + a.id + '"]');
      vEl.textContent = v;
      if (bumpId === a.id) { vEl.classList.remove('bump'); void vEl.offsetWidth; vEl.classList.add('bump'); }
      var bar = vEl.closest('.row').querySelector('.row-bar i');
      bar.style.width = (v / 14 * 100) + '%';
      var minus = vEl.parentNode.querySelector('[data-d="-1"]');
      var plus = vEl.parentNode.querySelector('[data-d="1"]');
      minus.disabled = v <= 0;
      plus.disabled = free <= 0;
    });
    var fe = $('#donutFree');
    fe.textContent = free;
    fe.setAttribute('class', 'donut-num' + (free === 0 ? ' zero' : ''));

    var checks = [
      { ok: alloc.sleep >= P.sleep[0] && alloc.sleep <= P.sleep[1], txt: 'Ύπνος ' + P.sleep[0] + '–' + P.sleep[1] + ' ώρες' },
      { ok: alloc.screen <= P.screenMax, txt: 'Οθόνη ψυχαγωγίας έως ' + P.screenMax + ' ' + (P.screenMax === 1 ? 'ώρα' : 'ώρες') },
      { ok: alloc.play >= P.playMin, txt: 'Παιχνίδι & κίνηση τουλάχιστον ' + P.playMin + ' ' + (P.playMin === 1 ? 'ώρα' : 'ώρες') },
      { ok: alloc.family >= P.familyMin, txt: 'Οικογένεια & γεύματα τουλάχιστον ' + P.familyMin + ' ώρες' }
    ];
    var prev = {};
    $$('li', checksBox).forEach(function (li, i) { prev[i] = li.classList.contains('ok'); });
    checksBox.innerHTML = '';
    var score = 0;
    checks.forEach(function (c, i) {
      if (c.ok) { score++; }
      var li = el('li', c.ok ? 'ok' : '', '<span class="mk">' + (c.ok ? '✔' : '✖') + '</span><span>' + c.txt + '</span>');
      if (c.ok && prev[i] === false) { /* pop animation μέσω class ok */ }
      checksBox.appendChild(li);
    });
    $('#gaugeScore').textContent = score;
    $$('.gauge-bar i').forEach(function (b, i) { b.classList.toggle('on', i < score); });
    var msg;
    if (free > 0) { msg = 'Έχετε ' + free + ' ώρες που δεν έχουν μοιραστεί ακόμη. Βάλτε τις κάπου.'; }
    else if (score === 4) { msg = ' Εξαιρετική ισορροπία! Παρατηρήστε τι «θυσιάστηκε» για να χωρέσουν όλα.'; }
    else if (score === 3) { msg = 'Σχεδόν! Δείτε ποιο κριτήριο υπολείπεται.'; }
    else { msg = 'Η οθόνη «τρώει» χρόνο από άλλα σημαντικά πράγματα. Δοκιμάστε να μεταφέρετε ώρες.'; }
    $('#gaugeMsg').textContent = msg;
    if (free === 0 && score === 4) { openGate('clock'); }
  }

  function setAge(a) {
    age = a;
    alloc = JSON.parse(JSON.stringify(PROFILES[a].def));
    $$('.age-btn').forEach(function (b) {
      var on = b.getAttribute('data-age') === a;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderClock();
  }

  rowsBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b || b.disabled) { return; }
    var id = b.getAttribute('data-act'), d = +b.getAttribute('data-d');
    var nv = alloc[id] + d;
    if (nv < 0) { return; }
    if (d > 0 && usedHours() >= 24) { return; }
    alloc[id] = nv;
    renderClock(id);
  });
  $$('.age-btn').forEach(function (b) {
    b.addEventListener('click', function () { setAge(b.getAttribute('data-age')); });
  });
  $('#clockReset').addEventListener('click', function () { setAge(age); });
  $('#clockHint').addEventListener('click', function () {
    alloc = JSON.parse(JSON.stringify(PROFILES[age].ideal));
    renderClock();
  });

  /* =====================================================
     3. ΚΑΡΤΕΣ
     ===================================================== */
  var CARDS = [
    { ico: '01', t: 'Ύπνος', b: 'Οι οθόνες αργά το βράδυ μπορούν να καθυστερήσουν τον ύπνο και να τον μικρύνουν. Λιγότερος ύπνος σημαίνει δυσκολία στη μάθηση και πιο ευέξαπτη διάθεση την επομένη.' },
    { ico: '02', t: 'Συγκέντρωση', b: 'Γρήγορες εναλλαγές εικόνων και συνεχείς ειδοποιήσεις μπορεί να κάνουν πιο δύσκολες τις «αργές» δραστηριότητες, όπως το διάβασμα ή το παιχνίδι με κατασκευές.' },
    { ico: '03', t: 'Διάθεση & Συμπεριφορά', b: 'Πολλά παιδιά δυσκολεύονται να σταματήσουν και αντιδρούν έντονα στο «κλείσιμο». Η σύγκριση με άλλους στα social μπορεί να επηρεάσει την αυτοεικόνα, ιδιαίτερα στους εφήβους.' },
    { ico: '04', t: 'Κίνηση & σώμα', b: 'Ο χρόνος που περνά καθιστός συχνά αντικαθιστά το παιχνίδι έξω. Λιγότερη κίνηση, κόπωση στα μάτια και κακή στάση σώματος είναι συνηθισμένες συνέπειες.' },
    { ico: '05', t: 'Η θετική πλευρά', b: 'Εκπαιδευτικό και δημιουργικό περιεχόμενο, βιντεοκλήσεις με συγγενείς και κοινή παρακολούθηση με τον γονιό έχουν αξία. Η ποιότητα και το πλαίσιο μετράνε όσο και η διάρκεια.', pos: true }
  ];
  var flipped = 0;
  (function () {
    var grid = $('#flipGrid');
    CARDS.forEach(function (c, i) {
      var b = el('button', 'flip' + (c.pos ? ' pos' : ''));
      b.type = 'button';
      b.setAttribute('aria-label', 'Κάρτα ' + (i + 1) + ': ' + c.t + '. Πατήστε για να γυρίσει.');
      b.innerHTML =
        '<div class="flip-in">' +
        '<div class="face front"><div class="big-ico" aria-hidden="true">' + c.ico + '</div><h3>' + c.t + '</h3><div class="tap">Πατήστε για να γυρίσει</div></div>' +
        '<div class="face back"><h3>' + c.t + '</h3><p>' + c.b + '</p></div></div>';
      b.addEventListener('click', function () {
        var was = b.classList.contains('flipped');
        b.classList.toggle('flipped');
        if (!was && !b.getAttribute('data-seen')) {
          b.setAttribute('data-seen', '1');
          flipped++;
          $('#cardsCount').textContent = flipped;
          if (flipped >= CARDS.length) { openGate('cards'); }
        }
      });
      grid.appendChild(b);
    });
    if (state.done.cards) { /* θα ενημερωθεί στο restore */ }
  })();

  /* =====================================================
     4. ΜΥΘΟΣ Ή ΠΡΑΓΜΑΤΙΚΟΤΗΤΑ
     ===================================================== */
  var MYTHS = [
    { s: 'Όσο περισσότερες οι ώρες οθόνης, τόσο χειρότερο το αποτέλεσμα, ανεξάρτητα από το τι βλέπει το παιδί.', a: false,
      w: 'Οι ώρες μετράνε, αλλά δεν είναι το μόνο. Το περιεχόμενο, το αν το παιδί είναι μόνο του ή με κάποιον, και το τι αντικαθιστά η οθόνη (ύπνο, κίνηση) αλλάζουν πολύ το αποτέλεσμα.' },
    { s: 'Η οθόνη λίγο πριν τον ύπνο μπορεί να δυσκολέψει το αποκοίμισμα.', a: true,
      w: 'Σωστά. Το περιεχόμενο που διεγείρει και το φως της οθόνης μπορούν να καθυστερήσουν τον ύπνο. Γι’ αυτό συστήνεται ένα διάστημα χωρίς οθόνες πριν την κατάκλιση.' },
    { s: 'Κάθε χρήση οθόνης έχει την ίδια επίδραση: παιχνίδι, σχολικό project και βίντεο είναι το ίδιο πράγμα.', a: false,
      w: 'Η δημιουργική ή εκπαιδευτική χρήση και η κοινή δραστηριότητα με τον γονιό διαφέρουν από τη συνεχή, παθητική κατανάλωση βίντεο. Αξίζει να ρωτάμε «τι κάνει το παιδί μου εκεί μέσα;».' },
    { s: 'Αν ο γονιός χρησιμοποιεί συνεχώς το κινητό μπροστά στο παιδί, αυτό επηρεάζει τις δικές του συνήθειες.', a: true,
      w: 'Σωστά. Τα παιδιά μαθαίνουν περισσότερο από αυτό που βλέπουν παρά από αυτό που ακούν. Οι κανόνες δουλεύουν όταν ισχύουν και για τους μεγάλους.' },
    { s: 'Η άμεση και απόλυτη απαγόρευση είναι πάντα η πιο αποτελεσματική λύση.', a: false,
      w: 'Οι απότομες απαγορεύσεις συχνά προκαλούν εντάσεις και κρυφή χρήση. Δουλεύουν καλύτερα οι σαφείς κανόνες που συμφωνούνται από κοινού, με συνέπεια και εναλλακτικές δραστηριότητες.' }
  ];
  var mIdx = 0, mScore = 0, mAnswered = false;
  var mCard = $('#mythCard');

  function renderMythDots() {
    var d = $('#mythDots'); d.innerHTML = '';
    for (var i = 0; i < MYTHS.length; i++) {
      var c = '';
      if (MYTHS[i].r === true) { c = 'ok'; } else if (MYTHS[i].r === false) { c = 'no'; } else if (i === mIdx) { c = 'cur'; }
      d.appendChild(el('i', c));
    }
  }
  function showMyth() {
    var m = MYTHS[mIdx];
    mAnswered = false;
    $('#mythNum').textContent = 'Ισχυρισμός ' + (mIdx + 1) + ' από ' + MYTHS.length;
    $('#mythText').textContent = '«' + m.s + '»';
    $('#mythBtns').hidden = false;
    $('#mythFb').hidden = true;
    mCard.classList.remove('swap'); void mCard.offsetWidth; mCard.classList.add('swap');
    renderMythDots();
  }
  $('#mythBtns').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ans]');
    if (!b || mAnswered) { return; }
    mAnswered = true;
    var ans = b.getAttribute('data-ans') === 'true';
    var m = MYTHS[mIdx];
    var ok = (ans === m.a);
    m.r = ok;
    if (ok) { mScore++; }
    $('#mythScore').textContent = mScore;
    var v = $('#mythVerdict');
    v.className = 'myth-verdict ' + (ok ? 'ok' : 'no');
    v.textContent = (ok ? '✔ Σωστά! ' : '✖ Όχι ακριβώς. ') + (m.a ? 'Αυτό ισχύει.' : 'Αυτό είναι μύθος.');
    $('#mythWhy').textContent = m.w;
    $('#mythBtns').hidden = true;
    $('#mythFb').hidden = false;
    $('#mythNext').textContent = mIdx === MYTHS.length - 1 ? 'Ολοκλήρωση ✓' : 'Επόμενος ισχυρισμός →';
    if (!ok) { mCard.classList.remove('shake'); void mCard.offsetWidth; mCard.classList.add('shake'); }
    renderMythDots();
  });
  $('#mythNext').addEventListener('click', function () {
    if (mIdx < MYTHS.length - 1) { mIdx++; showMyth(); }
    else { openGate('myth'); $('#mythFb').hidden = true; $('#mythText').textContent = 'Τέλεια! Απαντήσατε σωστά σε ' + mScore + ' από ' + MYTHS.length + '. Πατήστε «Συνέχεια».'; $('#mythNum').textContent = 'Ολοκληρώθηκε'; }
  });

  /* =====================================================
     5. ΣΕΝΑΡΙΟ
     ===================================================== */
  var SCN = [
    {
      story: '<p><b>Βράδυ Τρίτης.</b> Ο Αλέξανδρος (10 ετών) παίζει στο tablet εδώ και μία ώρα. Είναι 21:30, αύριο έχει σχολείο και δεν δείχνει διάθεση να σταματήσει. Εσείς, ως γονιός, τι κάνετε;</p>',
      choices: [
        { t: 'Παίρνω το tablet από τα χέρια του και λέω «τέλος, πήγαινε για ύπνο!»', d: -3, k: 'bad',
          f: 'Εκνευρισμός και κλάματα. Το παιδί νιώθει ότι «τιμωρείται» και το επόμενο βράδυ θα αντισταθεί περισσότερο. Ο ύπνος καθυστέρησε έτσι κι αλλιώς.' },
        { t: 'Τον προειδοποιώ ότι σε 10 λεπτά κλείνουμε και του προτείνω την ιστορία πριν τον ύπνο.', d: +3, k: 'good',
          f: 'Η προειδοποίηση τού δίνει χρόνο να ολοκληρώσει το παιχνίδι και η ιστορία είναι κάτι ευχάριστο μετά. Η μετάβαση γίνεται πιο ομαλά.', off: true },
        { t: 'Τον αφήνω «λίγο ακόμα», δεν θέλω καβγά.', d: -1, k: 'mid',
          f: 'Ο καβγάς αποφεύχθηκε, αλλά ο κανόνας έγινε ασαφής. Το «λίγο ακόμα» τείνει να μεγαλώνει και ο ύπνος θυσιάζεται.' }
      ]
    },
    {
      story: '<p><b>Το Σάββατο.</b> Ο Αλέξανδρος ρωτά: «Μπορώ να παίζω όσο θέλω σήμερα;» Πώς απαντάτε;</p>',
      choices: [
        { t: 'Όχι, τίποτα όλη τη μέρα, ούτε μισή ώρα!', d: -2, k: 'bad',
          f: 'Η απόλυτη άρνηση χωρίς εξήγηση προκαλεί αντίσταση και το παιδί ψάχνει τρόπους να παρακάμψει τον κανόνα.' },
        { t: 'Ναι, όσο θέλεις, είναι Σάββατο.', d: -2, k: 'bad',
          f: 'Χωρίς όρια η ώρα της οθόνης μπορεί να εκτοπίσει το παιχνίδι έξω και τα γεύματα, και η Δευτέρα θα είναι δύσκολη.' },
        { t: 'Κάθομαστε μαζί και συμφωνούμε: 1 ώρα το πρωί και 1 το απόγευμα, με βόλτα ανάμεσα. Εγώ θα παίξω μαζί σου μία από τις δύο.', d: +4, k: 'good',
          f: 'Κανόνας που φτιάχνεται μαζί με το παιδί, με σαφή όρια και με κοινή δραστηριότητα. Η συνεργασία και η εμπιστοσύνη ανεβαίνουν.' }
      ]
    }
  ];
  var trust = 5, sStep = 0, scnDelta = 0;

  function setTrust(v) {
    trust = Math.max(0, Math.min(10, v));
    $('#trustVal').textContent = trust;
    $('#trustFill').style.width = (trust * 10) + '%';
  }
  function renderScn() {
    var s = SCN[sStep];
    $('#scnStory').innerHTML = s.story;
    var box = $('#scnChoices'); box.innerHTML = '';
    s.choices.forEach(function (c, i) {
      var b = el('button', 'choice'); b.type = 'button'; b.textContent = c.t;
      b.addEventListener('click', function () { pickScn(i, b); });
      box.appendChild(b);
    });
    $('#scnFb').hidden = true;
    $('#scnNext').hidden = true;
  }
  function pickScn(i, btn) {
    var c = SCN[sStep].choices[i];
    $$('#scnChoices .choice').forEach(function (b) { b.disabled = true; });
    btn.classList.add('chosen');
    setTrust(trust + c.d);
    var fb = $('#scnFb');
    fb.className = 'scn-fb ' + c.k;
    fb.innerHTML = '<b>' + (c.k === 'good' ? ' Καλή επιλογή. ' : c.k === 'mid' ? ' Μέτρια επιλογή. ' : ' Δύσκολη επιλογή. ') + '</b>' + c.f;
    fb.hidden = false;
    if (c.off) { $('.scn-scene').classList.add('off'); }
    var nx = $('#scnNext');
    nx.hidden = false;
    nx.textContent = sStep === SCN.length - 1 ? 'Δείτε το αποτέλεσμα ✓' : 'Την επόμενη μέρα →';
  }
  $('#scnNext').addEventListener('click', function () {
    if (sStep < SCN.length - 1) {
      sStep++;
      $('.scn-scene').classList.remove('off');
      renderScn();
    } else {
      var msg;
      if (trust >= 8) { msg = ' Εξαιρετικά! Με προετοιμασία, σαφή όρια και συνεργασία το παιδί νιώθει ασφάλεια και η εμπιστοσύνη μεγαλώνει.'; }
      else if (trust >= 5) { msg = ' Καλή προσπάθεια. Δοκιμάστε να βάζετε προειδοποίηση και να συμφωνείτε κανόνες μαζί με το παιδί.'; }
      else { msg = ' Αξίζει να το ξαναδοκιμάσετε. Οι απότομες κινήσεις ή η έλλειψη ορίων μειώνουν τη συνεργασία. Πατήστε «Ξανά» για άλλη προσέγγιση.'; }
      $('.scn-scene').classList.add('off');
      $('#scnStory').innerHTML = '<p><b>Αποτέλεσμα:</b> ' + msg + '</p>';
      $('#scnChoices').innerHTML = '';
      var again = el('button', 'btn ghost', '↺ Ξανά το σενάριο');
      again.type = 'button';
      again.addEventListener('click', function () { sStep = 0; setTrust(5); $('.scn-scene').classList.remove('off'); renderScn(); });
      $('#scnChoices').appendChild(again);
      $('#scnFb').hidden = true;
      $('#scnNext').hidden = true;
      openGate('scenario');
    }
  });

  /* =====================================================
     6. ΚΟΥΙΖ
     ===================================================== */
  var QUIZ = [
    { q: 'Τι είναι πιο σημαντικό να λαμβάνουμε υπόψη όταν αξιολογούμε τον χρόνο οθόνης ενός παιδιού;',
      o: ['Μόνο τον αριθμό των ωρών', 'Το περιεχόμενο, το πλαίσιο και το τι αντικαθιστά η οθόνη', 'Μόνο τον τύπο της συσκευής', 'Αν οι φίλοι του έχουν τα ίδια όρια'], c: 1,
      w: 'Οι ώρες μετράνε, όμως το περιεχόμενο, το αν το παιδί είναι μόνο του και το ποιες δραστηριότητες αντικαθιστά (ύπνος, κίνηση) καθορίζουν το αποτέλεσμα.' },
    { q: 'Τι συμβαίνει συχνά όταν η οθόνη εκτοπίζει τον ύπνο;', o: ['Το παιδί γίνεται πιο ξεκούραστο', 'Δεν αλλάζει τίποτα', 'Δυσκολία συγκέντρωσης και πιο ευέξαπτη διάθεση την επομένη', 'Βελτιώνονται οι βαθμοί'], c: 2,
      w: 'Ο λιγότερος ύπνος σχετίζεται με δυσκολία συγκέντρωσης, χειρότερη μάθηση και πιο έντονες αντιδράσεις.' },
    { q: 'Ποια πρακτική βοηθά περισσότερο στη βραδινή ρουτίνα;', o: ['Να αφήνουμε τις συσκευές στο κρεβάτι «για το ξυπνητήρι»', 'Να τις κλείνουμε απότομα χωρίς προειδοποίηση', 'Οθόνες εκτός υπνοδωματίου και προειδοποίηση πριν το «κλείσιμο»', 'Να βλέπουμε βίντεο μέχρι να κοιμηθεί'], c: 2,
      w: 'Η προειδοποίηση, μια ήρεμη εναλλακτική (π.χ. ιστορία) και οι συσκευές εκτός υπνοδωματίου κάνουν τη μετάβαση πιο εύκολη.' },
    { q: 'Γιατί μετράει το δικό μας παράδειγμα ως γονείς;', o: ['Τα παιδιά μιμούνται όσα βλέπουν στους μεγάλους', 'Δεν μετράει καθόλου', 'Μόνο για τα μικρά παιδιά κάτω των 3 ετών', 'Μόνο όταν ο γονιός δουλεύει στον υπολογιστή'], c: 0,
      w: 'Οι κανόνες δουλεύουν καλύτερα όταν ισχύουν για όλους. Τα παιδιά μαθαίνουν από αυτό που βλέπουν.' },
    { q: 'Ποιο βήμα βοηθά ώστε οι κανόνες για τις οθόνες να τηρούνται;', o: ['Να τους ορίζουμε μόνοι μας χωρίς εξήγηση', 'Να τους συμφωνούμε με το παιδί και να είμαστε σταθεροί', 'Να τους αλλάζουμε κάθε μέρα', 'Να μην υπάρχουν κανόνες το Σαββατοκύριακο'], c: 1,
      w: 'Οι κανόνες που συζητιούνται από κοινού, είναι σαφείς και εφαρμόζονται με συνέπεια γίνονται πιο εύκολα αποδεκτοί.' }
  ];
  var qIdx = 0, qCorrect = 0, qLocked = false;
  var quizBox = $('#quiz');

  function renderQ() {
    var Q = QUIZ[qIdx];
    qLocked = false;
    quizBox.innerHTML = '';
    quizBox.appendChild(el('div', 'q-head', '<span>Ερώτηση ' + (qIdx + 1) + ' από ' + QUIZ.length + '</span><span>Βαθμός επιτυχίας: ' + PASS + '%</span>'));
    quizBox.appendChild(el('div', 'q-text', Q.q));
    var opts = el('div', 'q-opts');
    Q.o.forEach(function (t, i) {
      var b = el('button', 'q-opt'); b.type = 'button'; b.textContent = t;
      b.addEventListener('click', function () { answerQ(i, opts); });
      opts.appendChild(b);
    });
    quizBox.appendChild(opts);
    var fb = el('div', 'q-fb'); fb.hidden = true; fb.id = 'qFb';
    quizBox.appendChild(fb);
    var nx = el('button', 'btn primary', qIdx === QUIZ.length - 1 ? 'Δες το αποτέλεσμα ✓' : 'Επόμενη →');
    nx.type = 'button'; nx.id = 'qNext'; nx.hidden = true;
    nx.addEventListener('click', function () { if (qIdx < QUIZ.length - 1) { qIdx++; renderQ(); } else { finishQuiz(); } });
    quizBox.appendChild(nx);
  }
  function answerQ(i, opts) {
    if (qLocked) { return; }
    qLocked = true;
    var Q = QUIZ[qIdx];
    var btns = $$('.q-opt', opts);
    btns.forEach(function (b, k) {
      b.disabled = true;
      if (k === Q.c) { b.classList.add('right'); }
      else if (k === i) { b.classList.add('wrong'); }
    });
    if (i === Q.c) { qCorrect++; }
    var fb = $('#qFb');
    fb.innerHTML = '<b>' + (i === Q.c ? '✔ Σωστά! ' : '✖ Η σωστή απάντηση επισημαίνεται. ') + '</b>' + Q.w;
    fb.hidden = false;
    $('#qNext').hidden = false;
  }
  function finishQuiz() {
    var pct = Math.round(qCorrect / QUIZ.length * 100);
    var pass = pct >= PASS;
    state.score = pct;
    SCORM.set('cmi.core.score.min', 0);
    SCORM.set('cmi.core.score.max', 100);
    SCORM.set('cmi.core.score.raw', pct);
    if (pass) {
      state.passed = true;
      SCORM.set('cmi.core.lesson_status', 'passed');
      openGate('quiz');
    } else {
      SCORM.set('cmi.core.lesson_status', 'incomplete');
    }
    SCORM.commit();
    saveState();
    quizBox.innerHTML = '';
    var res = el('div', 'result');
    res.innerHTML =
      '<div class="ring' + (pass ? '' : ' fail') + '"><svg viewBox="0 0 160 160"><circle class="rbg" cx="80" cy="80" r="70"/><circle class="rfg" cx="80" cy="80" r="70" id="rfg"/></svg><b>' + pct + '%</b></div>' +
      '<h3>' + (pass ? ' Επιτυχία!' : 'Σχεδόν εκεί!') + '</h3>' +
      '<p>Απαντήσατε σωστά σε <b>' + qCorrect + '</b> από <b>' + QUIZ.length + '</b> ερωτήσεις. ' +
      (pass ? 'Πατήστε «Συνέχεια» για τη σύνοψη.' : 'Χρειάζεστε τουλάχιστον ' + PASS + '%. Δοκιμάστε ξανά.') + '</p>';
    quizBox.appendChild(res);
    if (!pass) {
      var retry = el('button', 'btn primary', '↺ Δοκιμάστε ξανά'); retry.type = 'button';
      retry.addEventListener('click', function () { qIdx = 0; qCorrect = 0; renderQ(); });
      res.appendChild(retry);
    }
    setTimeout(function () { var r = $('#rfg'); if (r) { r.style.strokeDashoffset = 439.8 * (1 - pct / 100); } }, 60);
    if (pass) { burst(); }
  }

  /* ---------- σύνοψη ---------- */
  function onSummary() {
    var line = $('#finalLine');
    if (state.score != null) {
      line.textContent = 'Βαθμός κουίζ: ' + state.score + '%. Η πρόοδός σας έχει καταγραφεί στην πλατφόρμα.';
    } else {
      line.textContent = 'Η πρόοδός σας έχει αποθηκευτεί.';
    }
    burst();
  }

  /* ---------- confetti ---------- */
  function burst() {
    var box = $('#confetti');
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
    var colors = ['#2f6fed', '#6c63ff', '#00a6a6', '#f4a300', '#e86a92', '#43b36b'];
    for (var i = 0; i < 40; i++) {
      var p = el('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = (2.2 + Math.random() * 2) + 's';
      p.style.animationDelay = (Math.random() * .6) + 's';
      p.style.borderRadius = Math.random() > .5 ? '50%' : '2px';
      box.appendChild(p);
      (function (n) { setTimeout(function () { if (n.parentNode) { n.parentNode.removeChild(n); } }, 5200); })(p);
    }
  }

  /* ---------- εκκίνηση ---------- */
  function init() {
    SCORM.init();
    loadState();
    buildClock();
    setAge('6-11');
    showMyth();
    setTrust(5);
    renderScn();
    renderQ();

    /* αποκατάσταση ολοκληρωμένων δραστηριοτήτων μετά από επανεκκίνηση */
    if (state.done.cards) {
      $$('.flip').forEach(function (f) { f.classList.add('flipped'); f.setAttribute('data-seen', '1'); });
      flipped = CARDS.length; $('#cardsCount').textContent = flipped;
    }
    if (state.done.myth) {
      mIdx = MYTHS.length - 1; mScore = MYTHS.length; $('#mythScore').textContent = mScore;
      $('#mythNum').textContent = 'Ολοκληρώθηκε';
      $('#mythText').textContent = 'Έχετε ήδη ολοκληρώσει αυτή τη δραστηριότητα.';
      $('#mythBtns').hidden = true; $('#mythFb').hidden = true;
      $('#mythDots').innerHTML = ''; for (var i = 0; i < MYTHS.length; i++) { $('#mythDots').appendChild(el('i', 'ok')); }
    }
    if (state.done.scenario) { $('#scnStory').innerHTML = '<p>Έχετε ήδη ολοκληρώσει το σενάριο. Μπορείτε να το ξαναπαίξετε:</p>'; $('#scnChoices').innerHTML = ''; var ag = el('button', 'btn ghost', '↺ Ξανά το σενάριο'); ag.type = 'button'; ag.addEventListener('click', function () { sStep = 0; setTrust(5); renderScn(); }); $('#scnChoices').appendChild(ag); }
    if (state.done.quiz && state.score != null) {
      quizBox.innerHTML = '<div class="result"><h3> Έχετε ολοκληρώσει το κουίζ</h3><p>Βαθμός: <b>' + state.score + '%</b></p></div>';
    }

    show(state.cur);
  }

  window.addEventListener('pagehide', function () { SCORM.finish(); });
  window.addEventListener('beforeunload', function () { SCORM.finish(); });

  init();
})();
