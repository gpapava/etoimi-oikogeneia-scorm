/* Επιπλέον animations: σπινθήρες επιβράβευσης, κίνηση τίτλου, διακοσμητικά σχήματα */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS = ['#8fd8bb', '#f4a58a', '#f3cf6a', '#8fb3e6', '#f1a9c0', '#a8d98a'];

  function sparkle(el) {
    if (reduce || !el || !el.getBoundingClientRect) { return; }
    var r = el.getBoundingClientRect();
    if (!r.width && !r.height) { return; }
    var cx = r.left + r.width / 2, cy = r.top + Math.min(r.height / 2, 60);
    for (var i = 0; i < 12; i++) {
      var s = document.createElement('span');
      var ang = (Math.PI * 2 * i / 12) + Math.random() * .5;
      var dist = 40 + Math.random() * 50;
      s.className = 'spark' + (i % 3 === 0 ? ' sq' : '');
      s.style.left = cx + 'px'; s.style.top = cy + 'px';
      s.style.background = COLORS[i % COLORS.length];
      s.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      document.body.appendChild(s);
      (function (n) { setTimeout(function () { if (n.parentNode) { n.parentNode.removeChild(n); } }, 900); })(s);
    }
  }

  var CLASS_SEL = '.q-opt.right,.hs.fixed,.myth-verdict.ok,.scn-fb.good,.tg-row.safe';
  var mo = new MutationObserver(function (list) {
    list.forEach(function (m) {
      var t = m.target;
      if (m.type === 'attributes') {
        if (m.attributeName === 'class' && t.matches && t.matches(CLASS_SEL) && (m.oldValue || '') !== t.className) { sparkle(t); }
        if (m.attributeName === 'disabled' && t.id === 'btnNext' && !t.disabled) {
          sparkle(t); t.classList.remove('ready'); void t.offsetWidth; t.classList.add('ready');
        }
      } else if (m.type === 'childList') {
        Array.prototype.forEach.call(m.addedNodes, function (n) {
          if (n.nodeType !== 1) { return; }
          if (n.matches('.bin li')) { sparkle(n); }
          if (n.matches('.result') && n.querySelector('.ring:not(.fail)')) { sparkle(n.querySelector('.ring')); }
        });
      }
    });
  });
  mo.observe(document.body, { attributes: true, attributeOldValue: true, attributeFilter: ['class', 'disabled'], childList: true, subtree: true });

  /* λέξη προς λέξη εμφάνιση του τίτλου */
  var h1 = document.querySelector('.hero-text h1');
  if (h1 && !reduce) {
    var words = h1.textContent.split(' ');
    h1.textContent = '';
    words.forEach(function (w, i) {
      var sp = document.createElement('span');
      sp.className = 'w'; sp.textContent = w;
      sp.style.animationDelay = (0.15 + i * 0.12) + 's';
      h1.appendChild(sp);
      if (i < words.length - 1) { h1.appendChild(document.createTextNode(' ')); }
    });
  }

  /* διακοσμητικά επίπεδα σχήματα στην εισαγωγή */
  var hero = document.querySelector('.hero');
  if (hero) {
    var deco = document.createElement('div');
    deco.className = 'deco'; deco.setAttribute('aria-hidden', 'true');
    ['circle', 'square', 'tri', 'ring', 'plus', 'circle b'].forEach(function (c, i) {
      var s = document.createElement('span'); s.className = 'd' + (i + 1) + ' ' + c;
      deco.appendChild(s);
    });
    hero.appendChild(deco);
  }
})();
