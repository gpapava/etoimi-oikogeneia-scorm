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
  function retrigger(node, cls) { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }

  var PASS = 70;
  var screens = $$('.screen');
  var TOTAL = screens.length;
  screens.forEach(function (s, i) {
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    s.setAttribute('data-num', p2(i + 1) + ' / ' + p2(screens.length));
  });
  var state = { cur: 0, max: 0, done: {}, passed: false, score: null };

  var ICONS = {
    router: '<rect x="3" y="14" width="18" height="6" rx="1.5"/><path d="M7 17h.01M11 17h.01"/><path d="M8.5 11a5 5 0 0 1 7 0M5.5 8a9 9 0 0 1 13 0"/>',
    cam: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>',
    tablet: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M11 18h2"/>',
    console: '<rect x="2" y="8" width="20" height="10" rx="5"/><path d="M7 11v4M5 13h4"/><circle cx="16" cy="12" r="1"/><circle cx="18.5" cy="14.5" r="1"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>'
  };
  function icon(n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; }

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
    house: 'Θωρακίστε και τις 6 συσκευές για να συνεχίσετε.',
    pass: 'Φτάστε σε κωδικό «Ισχυρός» ή καλύτερο για να συνεχίσετε.',
    sort: 'Τοποθετήστε και τις 8 κάρτες σωστά για να συνεχίσετε.',
    phish: 'Αξιολογήστε και τα 4 μηνύματα για να συνεχίσετε.',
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
  btnBack.addEventListener('click', function () { if (state.cur > 0) { show(state.cur - 1, true); } });
  $('#btnHome').addEventListener('click', function () { show(0, true); });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-action]');
    if (!t || t === btnNext || t === btnBack) { return; }
    if (t.getAttribute('data-action') === 'next') { show(Math.min(state.cur + 1, TOTAL - 1)); }
  });
  btnNext.parentNode.addEventListener('click', function (e) {
    if (e.target === gateHint && btnNext.disabled) { retrigger(gateHint, 'show'); }
  });

  /* =====================================================
     2. ΤΟ ΨΗΦΙΑΚΟ ΣΠΙΤΙ (hotspots)
     ===================================================== */
  var DEV = [
    { id: 'router', ico: 'router', name: 'Router Wi-Fi', x: 50, y: 30,
      risk: 'Το router έχει ακόμη τον κωδικό και το όνομα δικτύου που έβαλε ο κατασκευαστής και δεν έχει ενημερωθεί ποτέ. Όποιος τα ξέρει ή τα μαντέψει μπορεί να μπει στο δίκτυο.',
      fix: 'Αλλάξτε τον κωδικό διαχείρισης του router και τον κωδικό του Wi-Fi, ενεργοποιήστε WPA2 ή WPA3 και ελέγχετε κάθε τόσο για ενημερώσεις λογισμικού (firmware).' },
    { id: 'cam', ico: 'cam', name: 'Κάμερα / έξυπνη συσκευή', x: 27, y: 52,
      risk: 'Η κάμερα (π.χ. για το μωρό ή την είσοδο) λειτουργεί με τον προεπιλεγμένο κωδικό και είναι προσβάσιμη από το διαδίκτυο. Ξένοι μπορεί να δουν το βίντεο.',
      fix: 'Αλλάξτε αμέσως τον προεπιλεγμένο κωδικό, ενεργοποιήστε τις αυτόματες ενημερώσεις και την επαλήθευση σε δύο βήματα. Κλείστε την απομακρυσμένη πρόσβαση αν δεν τη χρειάζεστε.' },
    { id: 'tablet', ico: 'tablet', name: 'Tablet παιδιού', x: 73, y: 52,
      risk: 'Το tablet δεν έχει κλείδωμα οθόνης, επιτρέπει αγορές εντός εφαρμογών και ανοίγει οποιαδήποτε εφαρμογή ή ιστοσελίδα, ανεξάρτητα από την ηλικία.',
      fix: 'Ορίστε PIN, ενεργοποιήστε τον γονικό έλεγχο και ζητήστε έγκριση για αγορές. Επιτρέψτε μόνο εφαρμογές κατάλληλες για την ηλικία και κρατήστε το σύστημα ενημερωμένο.' },
    { id: 'console', ico: 'console', name: 'Κονσόλα / παιχνίδια', x: 27, y: 79,
      risk: 'Το προφίλ είναι δημόσιο και το chat δέχεται μηνύματα από οποιονδήποτε. Άγνωστοι μπορούν να έρθουν σε επαφή με το παιδί.',
      fix: 'Περιορίστε τα μηνύματα και τις προσκλήσεις σε φίλους. Κρύψτε το πραγματικό όνομα και τα προσωπικά στοιχεία από το προφίλ και δείξτε στο παιδί πώς γίνεται αποκλεισμός και αναφορά.' },
    { id: 'phone', ico: 'phone', name: 'Κινητό γονιού', x: 50, y: 79,
      risk: 'Ο ίδιος κωδικός χρησιμοποιείται σε πολλούς λογαριασμούς, δεν υπάρχει επαλήθευση σε δύο βήματα και το κινητό συνδέεται σε ανοιχτά δημόσια Wi-Fi.',
      fix: 'Χρησιμοποιήστε διαφορετικό κωδικό ανά λογαριασμό με διαχειριστή κωδικών, ενεργοποιήστε την επαλήθευση σε δύο βήματα και αποφύγετε ευαίσθητες ενέργειες (π.χ. e-banking) σε δημόσιο Wi-Fi.' },
    { id: 'laptop', ico: 'laptop', name: 'Οικογενειακός υπολογιστής', x: 73, y: 79,
      risk: 'Όλοι χρησιμοποιούν τον ίδιο λογαριασμό χωρίς όρια. Το λογισμικό είναι παλιό και δεν υπάρχουν αντίγραφα ασφαλείας.',
      fix: 'Δημιουργήστε ξεχωριστό λογαριασμό για το παιδί με τα κατάλληλα δικαιώματα, ενεργοποιήστε τις ενημερώσεις και κάντε τακτικά αντίγραφα ασφαλείας των σημαντικών αρχείων.' }
  ];
  var fixedSet = {};
  var selDev = null;

  function buildHouse() {
    var layer = $('#hsLayer');
    layer.innerHTML = '';
    DEV.forEach(function (d) {
      var b = el('button', 'hs', icon(d.ico) + '<span class="hs-l">' + d.name.split(' ')[0] + '</span>');
      b.type = 'button';
      b.id = 'hs-' + d.id;
      b.style.left = d.x + '%'; b.style.top = d.y + '%';
      b.setAttribute('aria-label', d.name + (fixedSet[d.id] ? ' (θωρακισμένο)' : ''));
      b.addEventListener('click', function () { selectDev(d.id); });
      layer.appendChild(b);
    });
  }
  function updateHouseMeter() {
    var n = Object.keys(fixedSet).length;
    $('#hsCount').textContent = n;
    var pct = Math.round(n / DEV.length * 100);
    $('#secPct').textContent = pct + '%';
    $('#secFill').style.width = pct + '%';
    if (n >= DEV.length) { openGate('house'); }
  }
  function selectDev(id) {
    selDev = id;
    $$('.hs').forEach(function (b) { b.classList.toggle('sel', b.id === 'hs-' + id); });
    var d = DEV.filter(function (x) { return x.id === id; })[0];
    var p = $('#hsPanel');
    var isFixed = !!fixedSet[id];
    p.innerHTML = '<div class="hs-card"><h3>' + icon(d.ico) + d.name + '</h3>' +
      '<div class="risk"><b> Ο κίνδυνος:</b> ' + d.risk + '</div>' +
      (isFixed ? '<div class="fixbox"><b> Η λύση:</b> ' + d.fix + '</div>'
        : '<button class="btn primary" id="hsFix" type="button"> Θωράκισε τη συσκευή</button>') + '</div>';
    if (!isFixed) {
      $('#hsFix').classList.add('wiggle');
      $('#hsFix').addEventListener('click', function () {
        fixedSet[id] = true;
        var hb = $('#hs-' + id); hb.classList.add('fixed');
        hb.setAttribute('aria-label', d.name + ' (θωρακισμένο)');
        updateHouseMeter();
        selectDev(id);
      });
    }
  }

  /* =====================================================
     3. ΚΩΔΙΚΟΙ
     ===================================================== */
  var WORDS = ['Thalassa', 'Vouno', 'Ilios', 'Fengari', 'Asteri', 'Kerasi', 'Limani', 'Karavi', 'Pagoto', 'Podilato', 'Lemoni', 'Portokali', 'Delfini', 'Sinefo', 'Ouranos', 'Gialos', 'Treno', 'Kastro', 'Potami', 'Violi', 'Melissa', 'Ombrela', 'Faros', 'Kipos', 'Triantafyllo', 'Giasemi', 'Koukouvagia', 'Petalouda', 'Mantarini', 'Kitrino'];
  var SYMS = '!@#$%&*?';
  var LVL = [
    { n: '', t: '—' },
    { n: 'Πολύ αδύναμος', t: 'σχεδόν αμέσως' },
    { n: 'Αδύναμος', t: 'λεπτά έως ώρες' },
    { n: 'Μέτριος', t: 'μέρες έως μήνες' },
    { n: 'Ισχυρός', t: 'πολλά χρόνια' },
    { n: 'Εξαιρετικός', t: 'πάρα πολλά χρόνια' }
  ];
  function evalPw(p) {
    var r = { lvl: 0, len: p.length, cls: 0, pattern: false, onlyDigits: false };
    if (!p) { return r; }
    var pool = 0, cls = 0;
    if (/[a-z]/.test(p)) { pool += 26; cls++; }
    if (/[A-Z]/.test(p)) { pool += 26; cls++; }
    if (/[α-ωάέήίόύώϊϋΐΰ]/.test(p)) { pool += 25; cls++; }
    if (/[Α-ΩΆΈΉΊΌΎΏ]/.test(p)) { pool += 25; cls++; }
    if (/[0-9]/.test(p)) { pool += 10; cls++; }
    if (/[^A-Za-z0-9Ͱ-Ͽἀ-῿]/.test(p)) { pool += 32; cls++; }
    var uniq = {}; var u = 0, i;
    for (i = 0; i < p.length; i++) { if (!uniq[p[i]]) { uniq[p[i]] = 1; u++; } }
    var effLen = Math.min(p.length, u * 2);
    var bits = effLen * Math.log(Math.max(pool, 2)) / Math.log(2);
    r.pattern = /(123|234|345|456|567|678|789|abc|qwe|asd|pass|admin|1111|0000|κωδικ|kodik|κλειδ|μπαμπ|μαμα|οικογεν)/i.test(p) || /(19|20)\d\d/.test(p);
    r.onlyDigits = /^[0-9]+$/.test(p);
    r.cls = cls;
    if (r.pattern) { bits *= 0.55; }
    if (r.onlyDigits) { bits *= 0.6; }
    var lvl = bits < 28 ? 1 : bits < 40 ? 2 : bits < 56 ? 3 : bits < 72 ? 4 : 5;
    if (r.pattern || r.onlyDigits) { lvl = Math.min(lvl, 2); }
    if (p.length < 8) { lvl = Math.min(lvl, 2); }
    r.lvl = lvl;
    return r;
  }
  var pwIn = $('#pwInput');
  function renderPw() {
    var r = evalPw(pwIn.value);
    var m = $('.pw-meter');
    m.className = 'pw-meter' + (r.lvl ? ' l' + r.lvl : '');
    $$('i', m).forEach(function (b, i) { b.classList.toggle('on', i < r.lvl); });
    $('#pwVerdict').textContent = r.lvl ? LVL[r.lvl].n : 'Γράψτε κάτι για να ξεκινήσουμε.';
    $('#pwTime').textContent = LVL[r.lvl].t;
    var pass = pwIn.value;
    var items = [
      { ok: r.len >= 12, t: 'Τουλάχιστον 12 χαρακτήρες' },
      { ok: r.cls >= 3 || r.len >= 16, t: 'Ποικιλία (κεφαλαία, πεζά, αριθμοί, σύμβολα) ή πολύ μεγάλο μήκος' },
      { ok: !!pass && !r.pattern && !r.onlyDigits, t: 'Χωρίς προφανή μοτίβα (123, abc, χρονολογίες, «κωδικός»)' }
    ];
    var box = $('#pwChecks'); box.innerHTML = '';
    items.forEach(function (c) {
      box.appendChild(el('li', c.ok ? 'ok' : '', '<span class="mk">' + (c.ok ? '✔' : '✖') + '</span><span>' + c.t + '</span>'));
    });
    if (r.lvl >= 4) { openGate('pass'); }
  }
  function randIdx(n) {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1); window.crypto.getRandomValues(a); return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }
  pwIn.addEventListener('input', renderPw);
  $('#pwToggle').addEventListener('click', function () {
    var show = pwIn.type === 'password';
    pwIn.type = show ? 'text' : 'password';
    this.textContent = show ? ' Απόκρυψη' : ' Εμφάνιση';
    this.setAttribute('aria-pressed', show ? 'true' : 'false');
  });
  $('#pwClear').addEventListener('click', function () { pwIn.value = ''; renderPw(); pwIn.focus(); });
  $('#pwGen').addEventListener('click', function () {
    var w = [], used = {};
    while (w.length < 4) { var k = randIdx(WORDS.length); if (!used[k]) { used[k] = 1; w.push(WORDS[k]); } }
    var num = String(10 + randIdx(90));
    var sym = SYMS.charAt(randIdx(SYMS.length));
    pwIn.type = 'text';
    var t = $('#pwToggle'); t.textContent = 'Απόκρυψη'; t.setAttribute('aria-pressed', 'true');
    pwIn.value = w.join('-') + num + sym;
    renderPw();
  });

  /* =====================================================
     4. ΤΙ ΜΟΙΡΑΖΟΜΑΙ
     ===================================================== */
  var SORT = [
    { t: 'Μια ζωγραφιά που έκανα στο σχολείο', c: 'safe', w: 'Δεν αποκαλύπτει προσωπικά στοιχεία και είναι ασφαλές να μοιραστεί.', h: 'Δεν περιέχει κανένα προσωπικό στοιχείο.' },
    { t: 'Η πλήρης διεύθυνση του σπιτιού μας', c: 'never', w: 'Η διεύθυνση δείχνει πού ακριβώς μένει η οικογένεια και δεν πρέπει να δημοσιεύεται.', h: 'Δείχνει πού βρίσκεται η οικογένεια.' },
    { t: 'Φωτογραφία με σχολική στολή και το όνομα του σχολείου', c: 'friends', w: 'Αποκαλύπτει πού πηγαίνει το παιδί κάθε μέρα. Μόνο με άτομα που εμπιστεύεστε και σε ιδιωτικό λογαριασμό.', h: 'Δείχνει τόπο και καθημερινή ρουτίνα.' },
    { t: 'Ο κωδικός μου στο παιχνίδι', c: 'never', w: 'Οι κωδικοί δεν δίνονται σε κανέναν, ούτε σε «φίλους» του παιχνιδιού.', h: 'Όποιος τον ξέρει μπαίνει στον λογαριασμό.' },
    { t: 'Φωτογραφία από τις διακοπές, αφού επιστρέψαμε σπίτι', c: 'friends', w: 'Καλύτερα να μοιράζεται μετά το ταξίδι και μόνο με άτομα που εμπιστευόμαστε.', h: 'Είναι προσωπική, αλλά όχι ιδιαίτερα ευαίσθητη όταν δημοσιεύεται αργότερα.' },
    { t: 'Ένα αστείο meme (χωρίς προσωπικά στοιχεία)', c: 'safe', w: 'Δεν αποκαλύπτει τίποτα για εμάς.', h: 'Δεν περιέχει προσωπικές πληροφορίες.' },
    { t: 'Πότε και για πόσο λείπουμε από το σπίτι', c: 'never', w: 'Δείχνει ότι το σπίτι είναι άδειο και μπορεί να γίνει στόχος.', h: 'Αφορά την ασφάλεια του σπιτιού.' },
    { t: 'Το σκορ μου στο παιχνίδι (με ψευδώνυμο)', c: 'safe', w: 'Με ψευδώνυμο και χωρίς προσωπικά στοιχεία είναι ασφαλές.', h: 'Δεν αποκαλύπτει ποιος είμαι.' }
  ];
  var sortSel = null, sortPlaced = 0;
  function buildSort() {
    var tray = $('#sortTray'); tray.innerHTML = '';
    SORT.forEach(function (s, i) {
      var b = el('button', 'sort-item', s.t);
      b.type = 'button'; b.setAttribute('data-i', i);
      b.style.animationDelay = (i * .06) + 's';
      b.addEventListener('click', function () {
        $$('.sort-item').forEach(function (x) { x.classList.remove('sel'); });
        if (sortSel === i) { sortSel = null; $$('.bin').forEach(function (x) { x.classList.remove('ready'); }); setSortFb('Επιλέξτε μια κάρτα για να ξεκινήσετε.', ''); return; }
        sortSel = i; b.classList.add('sel');
        $$('.bin').forEach(function (x) { x.classList.add('ready'); });
        setSortFb('Τώρα πατήστε το κουτί όπου ανήκει η κάρτα: «' + s.t + '»', '');
      });
      tray.appendChild(b);
    });
  }
  function setSortFb(t, k) { var f = $('#sortFb'); f.textContent = t; f.className = 'sort-fb ' + k; }
  $$('.bin').forEach(function (bin) {
    bin.addEventListener('click', function () {
      if (sortSel == null) { setSortFb('Επιλέξτε πρώτα μια κάρτα από πάνω.', ''); return; }
      var s = SORT[sortSel];
      var node = $('.sort-item[data-i="' + sortSel + '"]');
      if (s.c === bin.getAttribute('data-cat')) {
        bin.querySelector('ul').appendChild(el('li', '', s.t));
        node.parentNode.removeChild(node);
        sortSel = null; sortPlaced++;
        $$('.bin').forEach(function (x) { x.classList.remove('ready'); });
        $('#sortCount').textContent = sortPlaced;
        setSortFb('✔ Σωστά! ' + s.w, 'ok');
        if (sortPlaced >= SORT.length) { openGate('sort'); setSortFb(' Τέλεια! Τοποθετήσατε όλες τις κάρτες σωστά. Πατήστε «Συνέχεια».', 'ok'); }
      } else {
        retrigger(node, 'shake');
        setSortFb('✖ Όχι ακριβώς. Βοήθεια: ' + s.h, 'no');
      }
    });
  });

  /* =====================================================
     5. ΑΠΑΤΗ Ή ΑΣΦΑΛΕΣ
     ===================================================== */
  var PH = [
    { ico: '', from: 'ΤαχυΔέμα', chan: 'SMS · άγνωστος αριθμός',
      body: 'Το δέμα σας δεν παραδόθηκε. <mark>Πληρώστε 1,49€ εντός 24 ωρών</mark> στο <mark>http://paradosi-pakets.xyz/pay</mark> αλλιώς θα επιστραφεί.',
      scam: true, flags: ['Επείγον και προθεσμία για να μην προλάβετε να σκεφτείτε', 'Ύποπτος σύνδεσμος που δεν ανήκει στην εταιρεία', 'Ζητά πληρωμή για ένα δέμα που ίσως δεν περιμένετε'],
      why: 'Μην πατάτε τον σύνδεσμο. Ελέγξτε την παραγγελία από την επίσημη εφαρμογή ή τον ιστότοπο της εταιρείας.' },
    { ico: '', from: 'Σύλλογος γονέων (ομάδα σχολείου)', chan: 'Μήνυμα σε γνωστή ομάδα',
      body: 'Υπενθύμιση: αύριο στις 18:00 έχουμε συνάντηση γονέων στο σχολείο. Το πρόγραμμα υπάρχει στην πλατφόρμα που χρησιμοποιούμε ήδη.',
      scam: false, flags: ['Προέρχεται από γνωστή ομάδα και κανάλι', 'Δεν ζητά κωδικούς, χρήματα ή προσωπικά στοιχεία', 'Δεν περιέχει ύποπτο σύνδεσμο'],
      why: 'Δεν υπάρχουν κόκκινες σημαίες. Αν έχετε αμφιβολία, επιβεβαιώστε με το σχολείο από τον γνωστό τρόπο επικοινωνίας.' },
    { ico: '', from: 'Μεγάλη Κλήρωση', chan: 'Email · άγνωστος αποστολέας',
      body: '<mark>Συγχαρητήρια! Κερδίσατε ένα νέο smartphone!</mark> Απαντήστε με <mark>τα στοιχεία της κάρτας σας</mark> για τα έξοδα αποστολής.',
      scam: true, flags: ['Δώρο για διαγωνισμό που δεν δηλώσατε', 'Ζητά στοιχεία κάρτας', 'Άγνωστος αποστολέας και ασυνήθιστο αίτημα'],
      why: 'Οι νόμιμοι διαγωνισμοί δεν ζητούν στοιχεία κάρτας με απάντηση σε email. Διαγράψτε το μήνυμα και μην απαντήσετε.' },
    { ico: '', from: 'alex_pro12', chan: 'Chat παιχνιδιού · άγνωστος παίκτης',
      body: 'Είμαι κι εγώ 12! <mark>Δώσε μου τον κωδικό σου</mark> και θα σου χαρίσω <mark>δωρεάν skins</mark>. <mark>Μην το πεις σε κανέναν</mark> ',
      scam: true, flags: ['Ζητά κωδικό λογαριασμού', 'Δελεάζει με δώρο', 'Ζητά να κρατηθεί μυστικό από τους γονείς'],
      why: 'Το «μυστικό» είναι η μεγαλύτερη κόκκινη σημαία. Το παιδί πρέπει να ξέρει ότι μπορεί να σας το πει χωρίς να κινδυνεύει να τιμωρηθεί.' }
  ];
  var phIdx = 0, phScore = 0, phAnswered = false;
  var phCard = $('#phCard');
  function renderPhDots() {
    var d = $('#phDots'); d.innerHTML = '';
    PH.forEach(function (m, i) {
      var c = m.r === true ? 'ok' : m.r === false ? 'no' : (i === phIdx ? 'cur' : '');
      d.appendChild(el('i', c));
    });
  }
  function showPh() {
    var m = PH[phIdx];
    phAnswered = false;
    $('#phIco').textContent = m.from.charAt(0);
    $('#phFrom').textContent = m.from;
    $('#phChan').textContent = m.chan;
    $('#phBody').innerHTML = m.body;
    $('#phBtns').hidden = false; $('#phFb').hidden = true;
    phCard.classList.remove('reveal');
    retrigger(phCard, 'swap');
    renderPhDots();
  }
  $('#phBtns').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ans]');
    if (!b || phAnswered) { return; }
    phAnswered = true;
    var m = PH[phIdx];
    var ok = (b.getAttribute('data-ans') === 'scam') === m.scam;
    m.r = ok; if (ok) { phScore++; }
    $('#phScore').textContent = phScore;
    var v = $('#phVerdict');
    v.className = 'myth-verdict ' + (ok ? 'ok' : 'no');
    v.textContent = (ok ? '✔ Σωστά! ' : '✖ Όχι ακριβώς. ') + (m.scam ? 'Αυτό ήταν απάτη.' : 'Αυτό φαίνεται ασφαλές.');
    var fl = $('#phFlags'); fl.className = 'flags' + (m.scam ? '' : ' safe'); fl.innerHTML = '';
    m.flags.forEach(function (f) { fl.appendChild(el('li', '', (m.scam ? ' ' : ' ') + f)); });
    $('#phWhy').textContent = m.why;
    $('#phBtns').hidden = true; $('#phFb').hidden = false;
    $('#phNext').textContent = phIdx === PH.length - 1 ? 'Ολοκλήρωση ✓' : 'Επόμενο μήνυμα →';
    phCard.classList.add('reveal');
    renderPhDots();
  });
  $('#phNext').addEventListener('click', function () {
    if (phIdx < PH.length - 1) { phIdx++; showPh(); }
    else {
      openGate('phish');
      $('#phFb').hidden = true; $('#phBtns').hidden = true;
      $('#phBody').innerHTML = 'Τέλεια! Αναγνωρίσατε σωστά ' + phScore + ' από ' + PH.length + ' μηνύματα. Πατήστε «Συνέχεια».';
    }
  });

  /* =====================================================
     6. ΣΕΝΑΡΙΟ
     ===================================================== */
  var SCN = [
    { story: '<p><b>Απόγευμα Πέμπτης.</b> Η Μαρία (12 ετών) σας δείχνει στο κινητό ένα μήνυμα από κάποιον που γνώρισε σε ένα παιχνίδι. Της ζητά να συνεχίσουν τη συζήτηση σε άλλη εφαρμογή και να μην το πει σε κανέναν. Η Μαρία έχει μπερδευτεί και ανησυχεί. Τι κάνετε;</p>',
      choices: [
        { t: 'Της παίρνω το κινητό και της απαγορεύω το παιχνίδι.', d: -3, k: 'bad',
          f: 'Το παιδί θα νιώσει ότι τιμωρήθηκε επειδή σας το είπε και την επόμενη φορά μπορεί να μη σας πει τίποτα.' },
        { t: 'Την ευχαριστώ που μου το έδειξε, της λέω ότι δεν έκανε κάτι λάθος, κρατάω στιγμιότυπα, αποκλείω και αναφέρω τον λογαριασμό.', d: +3, k: 'good', block: true,
          f: 'Ακριβώς. Το παιδί νιώθει ασφάλεια, τα στιγμιότυπα βοηθούν αν χρειαστεί αναφορά και ο λογαριασμός αποκλείεται.' },
        { t: 'Της λέω να το αγνοήσει και δεν κάνω τίποτα άλλο.', d: -1, k: 'mid',
          f: 'Ο λογαριασμός παραμένει ενεργός και η επαφή μπορεί να συνεχιστεί. Χρειάζεται αποκλεισμός και αναφορά.' }
      ] },
    { story: '<p><b>Την επόμενη μέρα.</b> Η Μαρία σας ρωτά αν θα μπορεί να συνεχίσει να παίζει. Τι κάνετε για να αποφύγετε παρόμοιες καταστάσεις;</p>',
      choices: [
        { t: 'Διαγράφω όλες τις εφαρμογές και κόβω το διαδίκτυο.', d: -2, k: 'bad',
          f: 'Η υπερβολική απαγόρευση συχνά οδηγεί σε κρυφή χρήση και χάνεται η εμπιστοσύνη.' },
        { t: 'Της κάνω μια μεγάλη διάλεξη για όλους τους κινδύνους του διαδικτύου.', d: -1, k: 'mid',
          f: 'Οι μακροσκελείς διαλέξεις χάνουν την προσοχή του παιδιού. Μια σύντομη, ήρεμη κουβέντα με συγκεκριμένους κανόνες δουλεύει καλύτερα.' },
        { t: 'Βλέπουμε μαζί τις ρυθμίσεις απορρήτου και συμφωνούμε: «Αν κάποιος σου ζητήσει μυστικό ή κωδικό, μου το λες και δεν θα μπεις σε μπελάδες».', d: +4, k: 'good', block: true,
          f: 'Τέλεια. Οι ρυθμίσεις γίνονται πιο ασφαλείς και το παιδί ξέρει ότι μπορεί να έρθει σε εσάς με ασφάλεια.' }
      ] }
  ];
  var trust = 5, sStep = 0;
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
    $('#scnFb').hidden = true; $('#scnNext').hidden = true;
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
    if (c.block) { $('#scnScene').classList.add('blocked'); }
    var nx = $('#scnNext'); nx.hidden = false;
    nx.textContent = sStep === SCN.length - 1 ? 'Δείτε το αποτέλεσμα ✓' : 'Την επόμενη μέρα →';
  }
  function scnAgain() {
    sStep = 0; setTrust(5); $('#scnScene').classList.remove('blocked'); renderScn();
  }
  $('#scnNext').addEventListener('click', function () {
    if (sStep < SCN.length - 1) { sStep++; $('#scnScene').classList.remove('blocked'); renderScn(); return; }
    var msg;
    if (trust >= 8) { msg = ' Εξαιρετικά! Η ήρεμη αντίδραση και οι κοινοί κανόνες δυναμώνουν την εμπιστοσύνη και την ασφάλεια.'; }
    else if (trust >= 5) { msg = ' Καλή προσπάθεια. Θυμηθείτε: ήρεμη αντίδραση, αποκλεισμός και αναφορά, και κοινοί κανόνες χωρίς τιμωρία.'; }
    else { msg = ' Αξίζει να το ξαναδοκιμάσετε. Η τιμωρία και η αδράνεια μειώνουν την ασφάλεια και την εμπιστοσύνη. Πατήστε «Ξανά».'; }
    $('#scnStory').innerHTML = '<p><b>Αποτέλεσμα:</b> ' + msg + '</p>';
    var box = $('#scnChoices'); box.innerHTML = '';
    var again = el('button', 'btn ghost', '↺ Ξανά το σενάριο'); again.type = 'button';
    again.addEventListener('click', scnAgain);
    box.appendChild(again);
    $('#scnFb').hidden = true; $('#scnNext').hidden = true;
    openGate('scenario');
  });

  /* =====================================================
     7. ΚΟΥΙΖ
     ===================================================== */
  var QUIZ = [
    { q: 'Μόλις αγοράσατε ένα νέο router ή μια κάμερα. Ποιο είναι το πρώτο και πιο σημαντικό βήμα;',
      o: ['Να το αφήσουμε όπως ήρθε', 'Να του δώσουμε ένα αστείο όνομα', 'Να αλλάξουμε τον προεπιλεγμένο κωδικό', 'Να το κρύψουμε σε ένα ντουλάπι'], c: 2,
      w: 'Οι προεπιλεγμένοι κωδικοί είναι γνωστοί και εύκολα βρίσκονται. Η αλλαγή τους είναι το πρώτο βήμα.' },
    { q: 'Ποιος από τους παρακάτω κωδικούς είναι ο πιο ασφαλής;',
      o: ['123456789', 'Maria2015', 'κίτρινο-ποδήλατο-σύννεφο-λιμάνι', 'kodikos'], c: 2,
      w: 'Μια φράση από τυχαίες λέξεις είναι μακριά και δύσκολη στη μαντεψιά, αλλά εύκολη στην απομνημόνευση.' },
    { q: 'Λαμβάνετε SMS από «κούριερ» που ζητά άμεση πληρωμή μέσω συνδέσμου. Τι κάνετε;',
      o: ['Πατάω τον σύνδεσμο γρήγορα', 'Δεν πατάω τον σύνδεσμο και ελέγχω από την επίσημη εφαρμογή ή τον ιστότοπο', 'Προωθώ το μήνυμα σε όλους τους φίλους', 'Απαντώ με τα στοιχεία της κάρτας μου'], c: 1,
      w: 'Το επείγον και ο ύποπτος σύνδεσμος είναι κόκκινες σημαίες. Ελέγχουμε πάντα από το επίσημο κανάλι.' },
    { q: 'Ποιο από τα παρακάτω δεν πρέπει ποτέ να μοιραζόμαστε online;',
      o: ['Τον κωδικό πρόσβασης σε λογαριασμό', 'Ένα αστείο meme', 'Μια ζωγραφιά', 'Το σκορ σε ένα παιχνίδι με ψευδώνυμο'], c: 0,
      w: 'Οι κωδικοί δεν δίνονται σε κανέναν. Όποιος τους ξέρει μπαίνει στον λογαριασμό μας.' },
    { q: 'Το παιδί σας δείχνει ένα ανησυχητικό μήνυμα από άγνωστο. Ποια είναι η καλύτερη πρώτη αντίδραση;',
      o: ['Θυμώνω και του κόβω το διαδίκτυο', 'Το αγνοώ', 'Το ευχαριστώ που μου το είπε, κρατάω στιγμιότυπα και αποκλείω/αναφέρω τον λογαριασμό', 'Το κατηγορώ ότι μίλησε σε αγνώστους'], c: 2,
      w: 'Η ήρεμη στήριξη κρατά ανοιχτή την επικοινωνία, ενώ τα στιγμιότυπα και ο αποκλεισμός προστατεύουν το παιδί.' }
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
    var fb = el('div', 'q-fb'); fb.hidden = true; fb.id = 'qFb'; quizBox.appendChild(fb);
    var nx = el('button', 'btn primary', qIdx === QUIZ.length - 1 ? 'Δες το αποτέλεσμα ✓' : 'Επόμενη →');
    nx.type = 'button'; nx.id = 'qNext'; nx.hidden = true;
    nx.addEventListener('click', function () { if (qIdx < QUIZ.length - 1) { qIdx++; renderQ(); } else { finishQuiz(); } });
    quizBox.appendChild(nx);
  }
  function answerQ(i, opts) {
    if (qLocked) { return; }
    qLocked = true;
    var Q = QUIZ[qIdx];
    $$('.q-opt', opts).forEach(function (b, k) {
      b.disabled = true;
      if (k === Q.c) { b.classList.add('right'); } else if (k === i) { b.classList.add('wrong'); }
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
    if (pass) { state.passed = true; SCORM.set('cmi.core.lesson_status', 'passed'); openGate('quiz'); }
    else { SCORM.set('cmi.core.lesson_status', 'incomplete'); }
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
    $('#finalLine').textContent = state.score != null
      ? 'Βαθμός κουίζ: ' + state.score + '%. Η πρόοδός σας έχει καταγραφεί στην πλατφόρμα.'
      : 'Η πρόοδός σας έχει αποθηκευτεί.';
    burst();
  }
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
    buildHouse();
    selDev = null;
    renderPw();
    buildSort();
    showPh();
    setTrust(5);
    renderScn();
    renderQ();

    /* αποκατάσταση ολοκληρωμένων δραστηριοτήτων */
    if (state.done.house) {
      DEV.forEach(function (d) { fixedSet[d.id] = true; $('#hs-' + d.id).classList.add('fixed'); });
      updateHouseMeter();
    }
    if (state.done.pass) { /* η πύλη είναι ήδη ανοιχτή */ }
    if (state.done.sort) {
      SORT.forEach(function (s) { $('.bin[data-cat="' + s.c + '"] ul').appendChild(el('li', '', s.t)); });
      $('#sortTray').innerHTML = ''; sortPlaced = SORT.length; $('#sortCount').textContent = sortPlaced;
      setSortFb('Έχετε ήδη ολοκληρώσει αυτή τη δραστηριότητα.', 'ok');
    }
    if (state.done.phish) {
      phIdx = PH.length - 1; phScore = PH.length; $('#phScore').textContent = phScore;
      $('#phBody').textContent = 'Έχετε ήδη ολοκληρώσει αυτή τη δραστηριότητα.';
      $('#phBtns').hidden = true; $('#phFb').hidden = true;
      $('#phDots').innerHTML = ''; for (var i = 0; i < PH.length; i++) { $('#phDots').appendChild(el('i', 'ok')); }
    }
    if (state.done.scenario) {
      $('#scnStory').innerHTML = '<p>Έχετε ήδη ολοκληρώσει το σενάριο. Μπορείτε να το ξαναπαίξετε:</p>';
      var box = $('#scnChoices'); box.innerHTML = '';
      var ag = el('button', 'btn ghost', '↺ Ξανά το σενάριο'); ag.type = 'button'; ag.addEventListener('click', scnAgain);
      box.appendChild(ag);
    }
    if (state.done.quiz && state.score != null) {
      quizBox.innerHTML = '<div class="result"><h3> Έχετε ολοκληρώσει το κουίζ</h3><p>Βαθμός: <b>' + state.score + '%</b></p></div>';
    }
    show(state.cur);
  }

  window.addEventListener('pagehide', function () { SCORM.finish(); });
  window.addEventListener('beforeunload', function () { SCORM.finish(); });

  init();
})();
