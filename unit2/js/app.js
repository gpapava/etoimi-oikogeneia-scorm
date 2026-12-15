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

  var ICONS = {
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    scroll: '<path d="M7 6l5 5 5-5M7 13l5 5 5-5"/>',
    flame: '<path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>'
  };
  function icon(n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; }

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

  /* ---------- πλοήγηση ---------- */
  var btnNext = $('#btnNext'), btnBack = $('#btnBack'), gateHint = $('#gateHint');
  var GATE_TEXT = {
    mech: 'Πατήστε και τα 4 σημεία στο κινητό για να συνεχίσετε.',
    settings: 'Κάντε και τις 6 ρυθμίσεις ασφαλείς για να συνεχίσετε.',
    loot: 'Ανοίξτε 5 κουτιά για να συνεχίσετε.',
    filter: 'Σύρετε τον διακόπτη ως τα δύο άκρα για να συνεχίσετε.',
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
  btnNext.addEventListener('click', function () { if (state.cur < TOTAL - 1 && isGateOpen(state.cur)) { show(state.cur + 1); } });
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
     2. ΜΗΧΑΝΙΣΜΟΙ ΠΡΟΣΟΧΗΣ
     ===================================================== */
  var MECH = [
    { id: 'notif', ico: 'bell', name: 'Ειδοποιήσεις', x: 84, y: 5,
      how: 'Τα κόκκινα σημάδια, οι ήχοι και τα μηνύματα «σε περιμένουν» φέρνουν το παιδί πίσω στην εφαρμογή, ακόμα κι όταν δεν το σκεφτόταν.',
      fix: 'Κλείστε τις ειδοποιήσεις που δεν χρειάζονται και ρυθμίστε «μην ενοχλείτε» τις βραδινές ώρες και την ώρα του διαβάσματος.' },
    { id: 'streak', ico: 'flame', name: 'Σερί ημερών', x: 16, y: 5,
      how: 'Μια σειρά ημερών χωρίς διακοπή δημιουργεί την αίσθηση ότι «χάνεις» κάτι αν παραλείψεις μια μέρα, και το παιδί μπαίνει μόνο και μόνο για να μη σπάσει το σερί.',
      fix: 'Εξηγήστε ότι το σερί δεν είναι υποχρέωση και ότι είναι εντάξει να χαθεί. Αυτό που μετράει είναι η ζωή εκτός οθόνης.' },
    { id: 'scroll', ico: 'scroll', name: 'Άπειρο scroll', x: 50, y: 91,
      how: 'Η ροή δεν τελειώνει ποτέ και δεν υπάρχει φυσικό σημείο να σταματήσεις. Το επόμενο βίντεο ξεκινά αυτόματα.',
      fix: 'Συμφωνήστε πριν ξεκινήσει πόση ώρα θα διαρκέσει (π.χ. 20 λεπτά) και βάλτε χρονόμετρο ή αυτόματο όριο χρόνου.' },
    { id: 'like', ico: 'heart', name: 'Like & αντιδράσεις', x: 82, y: 52,
      how: 'Κάθε like λειτουργεί ως μικρή κοινωνική επιβράβευση και ο εγκέφαλος περιμένει την επόμενη. Τα παιδιά μπορεί να μετρούν την αξία τους σε αριθμούς.',
      fix: 'Μιλήστε ότι οι αριθμοί δεν μετρούν την αξία κανενός και αποφύγετε τις συγκρίσεις με το πόσα like παίρνουν οι άλλοι.' }
  ];
  var mechSeen = {};
  var FEEDC = ['#8fd8bb', '#f4a58a', '#f3cf6a', '#8fb3e6', '#f1a9c0', '#a8d98a'];
  function buildFeed() {
    var feed = $('#pmFeed'); feed.innerHTML = '';
    for (var rep = 0; rep < 2; rep++) {
      for (var i = 0; i < 6; i++) {
        feed.appendChild(el('div', 'pm-post',
          '<div class="pm-ph"><i class="pm-av" style="background:' + FEEDC[(i + 2) % 6] + '"></i><i class="pm-line"></i></div>' +
          '<div class="pm-img" style="background:' + FEEDC[i % 6] + '"></div>'));
      }
    }
  }
  function buildMech() {
    var layer = $('#mechLayer'); layer.innerHTML = '';
    MECH.forEach(function (m) {
      var b = el('button', 'hs', icon(m.ico));
      b.type = 'button'; b.id = 'mh-' + m.id;
      b.style.left = m.x + '%'; b.style.top = m.y + '%';
      b.setAttribute('aria-label', m.name);
      b.addEventListener('click', function () { selectMech(m.id); });
      layer.appendChild(b);
    });
  }
  function selectMech(id) {
    $$('#mechLayer .hs').forEach(function (b) { b.classList.toggle('sel', b.id === 'mh-' + id); });
    var m = MECH.filter(function (x) { return x.id === id; })[0];
    $('#mechPanel').innerHTML = '<div class="hs-card"><h3>' + icon(m.ico) + m.name + '</h3>' +
      '<div class="risk"><b>Πώς λειτουργεί:</b> ' + m.how + '</div>' +
      '<div class="fixbox"><b>Τι μπορούμε να κάνουμε:</b> ' + m.fix + '</div></div>';
    if (!mechSeen[id]) {
      mechSeen[id] = true;
      $('#mh-' + id).classList.add('fixed');
      var n = Object.keys(mechSeen).length;
      $('#mechCount').textContent = n;
      if (n >= MECH.length) { openGate('mech'); }
    }
  }

  /* =====================================================
     3. ΡΥΘΜΙΣΕΙΣ
     ===================================================== */
  var TG = [
    { id: 'private', name: 'Ιδιωτικός λογαριασμός', d: 'Μόνο όσους εγκρίνει η Μαρία βλέπουν τις αναρτήσεις της.', safeOn: true },
    { id: 'loc', name: 'Κοινοποίηση τοποθεσίας στις αναρτήσεις', d: 'Δείχνει πού βρίσκεται ή πού συχνάζει το παιδί.', safeOn: false },
    { id: 'dm', name: 'Μηνύματα από οποιονδήποτε', d: 'Επιτρέπει σε αγνώστους να στείλουν προσωπικό μήνυμα.', safeOn: false },
    { id: 'active', name: 'Εμφάνιση «ενεργός τώρα»', d: 'Δείχνει σε όλους πότε είναι συνδεδεμένο το παιδί.', safeOn: false },
    { id: 'tag', name: 'Έγκριση πριν εμφανιστώ σε ετικέτες', d: 'Οι φωτογραφίες που την επισημαίνουν περνούν πρώτα από έγκριση.', safeOn: true },
    { id: 'buy', name: 'Αγορές εντός εφαρμογής μόνο με έγκριση γονέα', d: 'Απαιτείται κωδικός ή έγκριση πριν από κάθε αγορά.', safeOn: true }
  ];
  var tgState = {};
  function tgSafeCount() { return TG.filter(function (t) { return tgState[t.id] === t.safeOn; }).length; }
  function buildTg() {
    var list = $('#tgList'); list.innerHTML = '';
    TG.forEach(function (t) {
      tgState[t.id] = !t.safeOn;
      var row = el('div', 'tg-row'); row.id = 'tg-' + t.id;
      row.innerHTML = '<div><div class="tg-name">' + t.name + '</div><div class="tg-why">' + t.d + '</div><div class="tg-badge">Ασφαλής ρύθμιση</div></div>' +
        '<button type="button" class="switch" role="switch" aria-checked="' + (tgState[t.id] ? 'true' : 'false') + '" aria-label="' + t.name + '"></button>';
      $('.switch', row).addEventListener('click', function () { setTg(t.id, !tgState[t.id]); });
      list.appendChild(row);
    });
    renderTg();
  }
  function setTg(id, v) {
    tgState[id] = v;
    renderTg();
  }
  function renderTg() {
    TG.forEach(function (t) {
      var row = $('#tg-' + t.id);
      $('.switch', row).setAttribute('aria-checked', tgState[t.id] ? 'true' : 'false');
      row.classList.toggle('safe', tgState[t.id] === t.safeOn);
    });
    var n = tgSafeCount();
    $('#tgCount').textContent = n;
    $('#tgPct').textContent = Math.round(n / TG.length * 100) + '%';
    $('#tgRing').style.strokeDashoffset = 314 * (1 - n / TG.length);
    $('#tgAvatar').classList.toggle('private', tgState.private === true);
    if (n >= TG.length) { openGate('settings'); }
  }

  /* =====================================================
     4. ΚΟΥΤΙΑ ΕΚΠΛΗΞΕΩΝ
     ===================================================== */
  var RAR = [
    { r: 'r1', p: 0.70, items: ['Κοινό αυτοκόλλητο', 'Κοινό καπέλο', 'Κοινή σημαία'] },
    { r: 'r2', p: 0.94, items: ['Ασημένια στολή', 'Ασυνήθιστο ξίφος'] },
    { r: 'r3', p: 0.99, items: ['Σπάνιο φτερό', 'Σπάνιος μανδύας'] },
    { r: 'r4', p: 1.01, items: ['Θρυλικός δράκος'] }
  ];
  var lootN = 0, lootLeg = 0, lootBusy = false;
  function money(n) { return n.toFixed(2).replace('.', ',') + ' €'; }
  function bump(node) { retrigger(node, 'bump'); }
  function openBox() {
    if (lootBusy) { return; }
    lootBusy = true;
    var chest = $('#chest'), item = $('#lootItem'), btn = $('#lootBtn');
    btn.disabled = true;
    item.classList.remove('show');
    chest.classList.remove('open');
    chest.classList.add('shake');
    setTimeout(function () {
      chest.classList.remove('shake');
      chest.classList.add('open');
      var x = Math.random(), tier = RAR[0], i;
      for (i = 0; i < RAR.length; i++) { if (x < RAR[i].p) { tier = RAR[i]; break; } }
      var name = tier.items[Math.floor(Math.random() * tier.items.length)];
      item.className = 'loot-item ' + tier.r;
      item.textContent = name;
      void item.offsetWidth;
      item.classList.add('show');
      lootN++;
      if (tier.r === 'r4') { lootLeg++; }
      $('#lootN').textContent = lootN; bump($('#lootN'));
      $('#lootSpent').textContent = money(lootN * 1.99); bump($('#lootSpent'));
      $('#lootLeg').textContent = lootLeg;
      $('#lootCount').textContent = Math.min(lootN, 5);
      if (lootN >= 5) { $('#lootFb').hidden = false; openGate('loot'); }
      setTimeout(function () { chest.classList.remove('open'); lootBusy = false; btn.disabled = false; }, 1500);
    }, 650);
  }
  $('#lootBtn').addEventListener('click', openBox);

  /* =====================================================
     5. ΦΙΛΤΡΟ
     ===================================================== */
  var cmpMin = 100, cmpMax = 0;
  var cmp = $('#cmp'), cmpRange = $('#cmpRange');
  function cmpUpdate() {
    var v = +cmpRange.value;
    cmp.style.setProperty('--v', v);
    if (v < cmpMin) { cmpMin = v; }
    if (v > cmpMax) { cmpMax = v; }
    if (cmpMin <= 6 && cmpMax >= 94) { revealCmp(); }
  }
  function revealCmp() {
    $('#cmpWait').hidden = true;
    $('#cmpReveal').hidden = false;
    openGate('filter');
  }
  cmpRange.addEventListener('input', cmpUpdate);

  /* =====================================================
     6. ΣΕΝΑΡΙΟ
     ===================================================== */
  var SCN = [
    { story: '<p><b>Απόγευμα Τετάρτης.</b> Ο Νίκος (11 ετών) σας ζητά να κατεβάσει μια πολύ δημοφιλή εφαρμογή βίντεο: «Όλοι οι φίλοι μου την έχουν, μόνο εγώ όχι!» Τι απαντάτε;</p>',
      choices: [
        { t: 'Όχι, είσαι πολύ μικρός. Τέλος η κουβέντα.', d: -2, k: 'bad',
          f: 'Χωρίς εξήγηση το παιδί νιώθει ότι δεν ακούγεται. Συχνά καταλήγει σε καβγά ή σε κρυφή χρήση από κάποιο φίλο.' },
        { t: 'Εντάξει, κατέβασέ την, δεν θέλω να στεναχωριέσαι.', d: -1, k: 'mid',
          f: 'Το παιδί χαίρεται, αλλά χωρίς κανόνες και χωρίς έλεγχο ηλικίας και ρυθμίσεων η χρήση μπορεί να ξεφύγει.' },
        { t: 'Θέλω να καταλάβω τι σου αρέσει εκεί. Δείξε μου και ας δούμε μαζί τους όρους ηλικίας και τις ρυθμίσεις.', d: +3, k: 'good', block: true,
          f: 'Το παιδί ακούγεται και η συζήτηση ανοίγει. Ελέγχετε μαζί τους όρους και τις ρυθμίσεις και αποφασίζετε από κοινού.' }
      ] },
    { story: '<p><b>Την επόμενη εβδομάδα.</b> Ο Νίκος έχει αρχίσει να κοιτάζει την εφαρμογή μέχρι αργά το βράδυ. Τι κάνετε;</p>',
      choices: [
        { t: 'Σβήνω την εφαρμογή χωρίς κουβέντα.', d: -2, k: 'bad',
          f: 'Η απότομη κίνηση μπορεί να σπάσει την εμπιστοσύνη και να οδηγήσει σε κρυφή χρήση.' },
        { t: 'Δεν κάνω τίποτα, θα του περάσει.', d: -1, k: 'mid',
          f: 'Ο ύπνος και η διάθεση του παιδιού επηρεάζονται και η συμφωνία χάνει την αξία της.' },
        { t: 'Ξαναβλέπουμε τη συμφωνία μας: χρόνος, συσκευές εκτός υπνοδωματίου τη νύχτα και μια εναλλακτική ευχάριστη δραστηριότητα με φίλους.', d: +4, k: 'good', block: true,
          f: 'Οι κανόνες ανανεώνονται μαζί με το παιδί, με σαφή όρια και με εναλλακτική. Η συνεργασία μεγαλώνει.' }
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
    fb.innerHTML = '<b>' + (c.k === 'good' ? 'Καλή επιλογή. ' : c.k === 'mid' ? 'Μέτρια επιλογή. ' : 'Δύσκολη επιλογή. ') + '</b>' + c.f;
    fb.hidden = false;
    if (c.block) { $('#scnScene').classList.add('blocked'); }
    var nx = $('#scnNext'); nx.hidden = false;
    nx.textContent = sStep === SCN.length - 1 ? 'Δείτε το αποτέλεσμα ✓' : 'Την επόμενη εβδομάδα →';
  }
  function scnAgain() { sStep = 0; setTrust(5); $('#scnScene').classList.remove('blocked'); renderScn(); }
  $('#scnNext').addEventListener('click', function () {
    if (sStep < SCN.length - 1) { sStep++; $('#scnScene').classList.remove('blocked'); renderScn(); return; }
    var msg;
    if (trust >= 8) { msg = 'Εξαιρετικά! Το ενδιαφέρον, οι κοινοί κανόνες και η εναλλακτική κρατούν την εμπιστοσύνη και την ασφάλεια ψηλά.'; }
    else if (trust >= 5) { msg = 'Καλή προσπάθεια. Θυμηθείτε: ακούμε πρώτα, βλέπουμε μαζί τους όρους και συμφωνούμε κανόνες που ελέγχουμε στην πορεία.'; }
    else { msg = 'Αξίζει να το ξαναδοκιμάσετε. Η άρνηση χωρίς εξήγηση ή η αδιαφορία μειώνουν τη συνεργασία. Πατήστε «Ξανά».'; }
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
    { q: 'Τι είναι το «άπειρο scroll»;',
      o: ['Μια ροή περιεχομένου που δεν τελειώνει, ώστε να συνεχίζουμε να κοιτάζουμε', 'Ένα όριο χρόνου που βάζουν οι γονείς', 'Μια ρύθμιση που κλείνει την εφαρμογή', 'Ένας τρόπος να σβήνουμε ειδοποιήσεις'], c: 0,
      w: 'Η ροή δεν έχει φυσικό τέλος και το επόμενο περιεχόμενο εμφανίζεται συνεχώς, γι' + "'" + ' αυτό είναι δύσκολο να σταματήσουμε.' },
    { q: 'Ποια ρύθμιση βοηθά περισσότερο στην προστασία ενός προφίλ παιδιού;',
      o: ['Δημόσιος λογαριασμός για περισσότερους ακολούθους', 'Κοινοποίηση τοποθεσίας σε κάθε ανάρτηση', 'Ιδιωτικός λογαριασμός και μηνύματα μόνο από εγκεκριμένους', 'Εμφάνιση «ενεργός τώρα» σε όλους'], c: 2,
      w: 'Ο ιδιωτικός λογαριασμός και τα μηνύματα μόνο από γνωστούς μειώνουν την επαφή με αγνώστους.' },
    { q: 'Γιατί τα «κουτιά εκπλήξεων» σε παιχνίδια θέλουν προσοχή;',
      o: ['Επειδή είναι πάντα δωρεάν', 'Επειδή η τυχαία ανταμοιβή ενθαρρύνει επαναλαμβανόμενες αγορές', 'Επειδή αλλάζουν τη γλώσσα του παιχνιδιού', 'Επειδή κάνουν το παιχνίδι πιο αργό'], c: 1,
      w: 'Η προσμονή του «ίσως το επόμενο» και η τυχαία ανταμοιβή μοιάζουν με τα φρουτάκια και ωθούν σε νέες αγορές.' },
    { q: 'Το παιδί σας λέει «όλοι το έχουν». Ποια αντίδραση βοηθά;',
      o: ['Να του πω αμέσως όχι', 'Να το αγνοήσω', 'Να το αφήσω χωρίς κανόνες', 'Να το ακούσω, να δούμε μαζί όρους και ρυθμίσεις και να συμφωνήσουμε κανόνες'], c: 3,
      w: 'Η συζήτηση και η κοινή εξέταση των ρυθμίσεων κρατούν ανοιχτή την επικοινωνία και βάζουν όρια.' },
    { q: 'Τι είναι σημαντικό να θυμόμαστε για τις φωτογραφίες με φίλτρα;',
      o: ['Δείχνουν πάντα την πραγματικότητα', 'Συχνά είναι επεξεργασμένες και δεν πρέπει να γίνονται μέτρο σύγκρισης', 'Μόνο τα παιδιά τις επεξεργάζονται', 'Δεν επηρεάζουν ποτέ την αυτοεικόνα'], c: 1,
      w: 'Οι εικόνες online είναι συχνά επεξεργασμένες και επιλεγμένες. Η σύγκριση μαζί τους μπορεί να επηρεάσει την αυτοεικόνα.' }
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
      '<h3>' + (pass ? 'Επιτυχία!' : 'Σχεδόν εκεί!') + '</h3>' +
      '<p>Απαντήσατε σωστά σε <b>' + qCorrect + '</b> από <b>' + QUIZ.length + '</b> ερωτήσεις. ' +
      (pass ? 'Πατήστε «Συνέχεια» για τη σύνοψη.' : 'Χρειάζεστε τουλάχιστον ' + PASS + '%. Δοκιμάστε ξανά.') + '</p>';
    quizBox.appendChild(res);
    if (!pass) {
      var retry = el('button', 'btn primary', '↺ Δοκιμάστε ξανά'); retry.type = 'button';
      retry.addEventListener('click', function () { qIdx = 0; qCorrect = 0; renderQ(); });
      res.appendChild(retry);
    }
    setTimeout(function () { var r = $('#rfg'); if (r) { r.style.strokeDashoffset = 439.8 * (1 - pct / 100); } }, 60);
  }

  function onSummary() {
    $('#finalLine').textContent = state.score != null
      ? 'Βαθμός κουίζ: ' + state.score + '%. Η πρόοδός σας έχει καταγραφεί στην πλατφόρμα.'
      : 'Η πρόοδός σας έχει αποθηκευτεί.';
  }

  /* ---------- εκκίνηση ---------- */
  function init() {
    SCORM.init();
    loadState();
    buildFeed();
    buildMech();
    buildTg();
    setTrust(5);
    renderScn();
    renderQ();

    /* αποκατάσταση ολοκληρωμένων δραστηριοτήτων */
    if (state.done.mech) {
      MECH.forEach(function (m) { mechSeen[m.id] = true; $('#mh-' + m.id).classList.add('fixed'); });
      $('#mechCount').textContent = MECH.length;
    }
    if (state.done.settings) { TG.forEach(function (t) { tgState[t.id] = t.safeOn; }); renderTg(); }
    if (state.done.loot) { lootN = 5; $('#lootN').textContent = 5; $('#lootSpent').textContent = money(5 * 1.99); $('#lootCount').textContent = 5; $('#lootFb').hidden = false; }
    if (state.done.filter) { cmpMin = 0; cmpMax = 100; revealCmp(); }
    if (state.done.scenario) {
      $('#scnStory').innerHTML = '<p>Έχετε ήδη ολοκληρώσει το σενάριο. Μπορείτε να το ξαναπαίξετε:</p>';
      var box = $('#scnChoices'); box.innerHTML = '';
      var ag = el('button', 'btn ghost', '↺ Ξανά το σενάριο'); ag.type = 'button'; ag.addEventListener('click', scnAgain);
      box.appendChild(ag);
    }
    if (state.done.quiz && state.score != null) {
      quizBox.innerHTML = '<div class="result"><h3>Έχετε ολοκληρώσει το κουίζ</h3><p>Βαθμός: <b>' + state.score + '%</b></p></div>';
    }
    show(state.cur);
  }

  window.addEventListener('pagehide', function () { SCORM.finish(); });
  window.addEventListener('beforeunload', function () { SCORM.finish(); });

  init();
})();
