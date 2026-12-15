/* Ελάφρυς wrapper SCORM 1.2. Αν δεν βρεθεί LMS, δουλεύει αυτόνομα (χωρίς αποθήκευση). */
var SCORM = (function () {
  'use strict';
  var api = null, connected = false, startTime = null, finished = false;

  function findAPI(win) {
    var tries = 0;
    while (win && !win.API && win.parent && win.parent !== win && tries < 20) {
      win = win.parent; tries++;
    }
    return (win && win.API) ? win.API : null;
  }

  function locate() {
    var a = findAPI(window);
    if (!a && window.opener) {
      try { a = findAPI(window.opener); } catch (e) { a = null; }
    }
    return a;
  }

  function init() {
    try { api = locate(); } catch (e) { api = null; }
    if (!api) { return false; }
    connected = String(api.LMSInitialize('')) === 'true';
    if (connected) {
      startTime = new Date();
      var st = get('cmi.core.lesson_status');
      if (!st || st === 'not attempted') { set('cmi.core.lesson_status', 'incomplete'); }
      commit();
    }
    return connected;
  }

  function get(k) {
    if (!connected) { return ''; }
    try { return String(api.LMSGetValue(k)); } catch (e) { return ''; }
  }
  function set(k, v) {
    if (!connected) { return false; }
    try { return String(api.LMSSetValue(k, String(v))) === 'true'; } catch (e) { return false; }
  }
  function commit() {
    if (!connected) { return false; }
    try { return String(api.LMSCommit('')) === 'true'; } catch (e) { return false; }
  }

  function pad(n, l) { n = String(n); while (n.length < l) { n = '0' + n; } return n; }
  function sessionTime() {
    var ms = new Date() - startTime;
    var s = Math.floor(ms / 1000);
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return pad(h, 4) + ':' + pad(m, 2) + ':' + pad(sec, 2);
  }

  function finish() {
    if (!connected || finished) { return; }
    finished = true;
    try {
      set('cmi.core.session_time', sessionTime());
      commit();
      api.LMSFinish('');
    } catch (e) { /* ignore */ }
  }

  return {
    init: init, get: get, set: set, commit: commit, finish: finish,
    isConnected: function () { return connected; }
  };
})();
