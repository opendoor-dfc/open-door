// OPEN DOOR pilot: progress, passport, quiz and opportunity filters.
// Everything is saved only in this browser (localStorage). Nothing is sent anywhere.
(function () {
  var KEY = 'od-progress';
  var TOTAL = window.OD_TOTAL_MODULES || 6;

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.modules && s.apps && s.outcomes) {
        // Drop ticks for modules that no longer exist (the programme went from 6 to 3 modules).
        s.modules = s.modules.filter(function (n) { return n >= 1 && n <= TOTAL; });
        return s;
      }
    } catch (e) {}
    return { modules: [], apps: [], outcomes: [] };
  }
  var state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    updateAll();
  }

  function $(id) { return document.getElementById(id); }
  function setText(id, text) { var e = $(id); if (e) e.textContent = text; }

  // ---------- Progress, dashboard and stamps ----------
  function updateAll() {
    var n = state.modules.length;
    var pct = Math.min(100, n / TOTAL * 100);
    ['module-progress', 'dash-progress'].forEach(function (id) { var e = $(id); if (e) e.style.width = pct + '%'; });
    setText('module-count', n + ' of ' + TOTAL + ' modules completed');
    setText('dash-mod-count', n + ' of ' + TOTAL + ' modules');
    setText('dash-app-count', state.apps.length + ' / 5');
    setText('stamp1-status', n >= TOTAL ? 'Earned' : 'In progress');
    setText('stamp2-status', state.apps.length + ' / 5');
    var s1 = $('stamp1'); if (s1) s1.classList.toggle('earned', n >= TOTAL);
    var s2 = $('stamp2'); if (s2) s2.classList.toggle('earned', state.apps.length >= 5);
    document.querySelectorAll('input[data-module]').forEach(function (box) {
      box.checked = state.modules.indexOf(Number(box.dataset.module)) !== -1;
    });
    renderPassport();
  }

  function renderPassport() {
    var log = $('passport-log');
    if (!log) return;
    var items = [];
    if (state.modules.length >= TOTAL) items.push('Foundation Certificate completed. Stamp 1 earned.');
    if (state.apps.length >= 5) items.push('Five applications submitted with evidence. Stamp 2 earned.');
    state.outcomes.forEach(function (o) {
      items.push(o.name + ': ' + (o.type === 'received' ? 'Opportunity received' : 'Opportunity completed') + ' (evidence file: ' + o.proof + ').');
    });
    log.textContent = '';
    if (!items.length) { log.textContent = 'Your milestones will appear here as you complete them.'; return; }
    items.forEach(function (text) { var p = document.createElement('p'); p.textContent = '• ' + text; log.appendChild(p); });
  }

  // Module checkboxes
  document.addEventListener('change', function (e) {
    var box = e.target.closest && e.target.closest('input[data-module]');
    if (!box) return;
    var i = Number(box.dataset.module);
    state.modules = state.modules.filter(function (x) { return x !== i; });
    if (box.checked) state.modules.push(i);
    save();
  });

  // Opportunity buttons
  document.addEventListener('click', function (e) {
    var saveBtn = e.target.closest && e.target.closest('[data-save]');
    if (saveBtn) { alert('Saved in this prototype session. A live site would store this in your account.'); return; }
    var sub = e.target.closest && e.target.closest('[data-submit]');
    if (!sub) return;
    var id = sub.dataset.submit;
    if (state.apps.some(function (a) { return a.id === id; })) { alert('This demo opportunity is already marked submitted.'); return; }
    var proof = prompt('Enter a proof file name (demo only), e.g. confirmation.png');
    if (!proof) return;
    state.apps.push({ id: id, proof: proof, date: new Date().toISOString() });
    save();
    alert('Marked as submitted with a proof-file name. This is not a selection or offer.');
  });

  // Passport outcome form
  var form = $('outcome-form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('outcome-name').value.trim(), type = $('outcome-type').value, proof = $('outcome-proof').value.trim();
    if (!name || !proof) { alert('Enter the opportunity name and a proof file name for this demo.'); return; }
    state.outcomes.push({ name: name, type: type, proof: proof, date: new Date().toISOString() });
    save();
    $('outcome-name').value = ''; $('outcome-proof').value = '';
    alert('Outcome added to this browser demo. A production site must securely upload and review the evidence.');
  });

  // ---------- Opportunity topics, search and filters ----------
  var search = $('search'), typeF = $('type-filter'), regF = $('region-filter');
  var tabs = document.querySelectorAll('.tab[data-topic]');
  var topic = '';
  // Opportunities marked "Worldwide" show up for every region.
  function matchesRegion(o, r) {
    if (!r) return true;
    var regions = (o.dataset.region || '').split('|');
    return regions.indexOf(r) !== -1 || regions.indexOf('Worldwide') !== -1;
  }
  function filterOpps() {
    var q = (search.value || '').toLowerCase(), t = typeF.value, r = regF ? regF.value : '', shown = 0;
    document.querySelectorAll('.opp').forEach(function (o) {
      var ok = (!q || o.dataset.search.indexOf(q) !== -1) && (!t || o.dataset.type === t) && (!topic || o.dataset.topic === topic) && matchesRegion(o, r);
      o.hidden = !ok;
      if (ok) shown++;
    });
    var empty = $('opp-empty'); if (empty) empty.hidden = shown > 0;
    setText('opp-count', shown === 1 ? '1 opportunity' : shown + ' opportunities');
  }
  function selectTopic(value) {
    topic = value;
    tabs.forEach(function (tab) { tab.setAttribute('aria-selected', tab.dataset.topic === value ? 'true' : 'false'); });
    filterOpps();
  }
  if (search && typeF) {
    search.addEventListener('input', filterOpps);
    typeF.addEventListener('change', filterOpps);
    if (regF) regF.addEventListener('change', filterOpps);
    tabs.forEach(function (tab) { tab.addEventListener('click', function () { selectTopic(tab.dataset.topic); }); });
    // The quiz result links here with ?topic=… so the matching topic is preselected.
    var wanted = new URLSearchParams(location.search).get('topic');
    var known = [].some.call(tabs, function (tab) { return tab.dataset.topic === wanted; });
    selectTopic(wanted && known ? wanted : '');
  }

  // ---------- Share an opportunity: a dialog that opens a prepared email, nothing is stored ----------
  var share = $('share'), dialog = $('share-dialog'), mailText = '';
  if (share && dialog) {
    var val = function (id) { return ($(id).value || '').trim(); };
    document.querySelectorAll('[data-share-open]').forEach(function (b) {
      b.addEventListener('click', function () { $('sh-send').hidden = true; dialog.showModal(); $('sh-name').focus(); });
    });
    document.querySelectorAll('[data-share-close]').forEach(function (b) {
      b.addEventListener('click', function () { dialog.close(); });
    });
    // Clicking the dimmed backdrop closes the dialog too.
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
    share.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!val('sh-title') || !val('sh-link')) { $('sh-hint').hidden = false; return; }
      $('sh-hint').hidden = true;
      mailText = [
        'Opportunity title: ' + val('sh-title'),
        'Official link: ' + val('sh-link'),
        'Topic: ' + val('sh-topic'),
        'Category: ' + val('sh-type'),
        'Delivery mode: ' + val('sh-mode'),
        'Duration: ' + val('sh-duration'),
        'Why I recommend it: ' + val('sh-why'),
        '',
        'Suggested by: ' + val('sh-name') + (val('sh-role') ? ' (' + val('sh-role') + ')' : '')
      ].join('\n');
      // Offer several ways to send: webmail links avoid the "no app associated" error on computers without an email app.
      var to = share.dataset.email, subject = 'Opportunity for OPEN DOOR: ' + val('sh-title');
      var enc = encodeURIComponent;
      $('sh-gmail').href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + enc(to) + '&su=' + enc(subject) + '&body=' + enc(mailText);
      $('sh-outlook').href = 'https://outlook.live.com/mail/0/deeplink/compose?to=' + enc(to) + '&subject=' + enc(subject) + '&body=' + enc(mailText);
      $('sh-mailapp').href = 'mailto:' + to + '?subject=' + enc(subject) + '&body=' + enc(mailText);
      $('sh-copied').hidden = true;
      $('sh-send').hidden = false;
      $('sh-send').scrollIntoView({ block: 'nearest' });
    });
    $('sh-copy').addEventListener('click', function () {
      var done = function () { $('sh-copied').hidden = false; };
      var text = 'To: ' + share.dataset.email + '\n\n' + mailText;
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
    });
  }

  // ---------- Find Your Path quiz (nothing is saved) ----------
  var questions = window.OD_QUIZ, fields = window.OD_QUIZ_FIELDS;
  if (questions && $('quiz-box')) {
    var qi = 0, answers = [];
    var render = function () {
      var q = questions[qi];
      setText('quiz-step-label', 'Question ' + (qi + 1) + ' of ' + questions.length);
      $('quiz-progress').style.width = ((qi + 1) / questions.length * 100) + '%';
      setText('quiz-question', q.question);
      var box = $('quiz-options'); box.textContent = '';
      q.answers.forEach(function (text, i) {
        var label = document.createElement('label'); label.className = 'checkrow';
        var input = document.createElement('input'); input.type = 'radio'; input.name = 'q' + qi; input.value = i;
        if (answers[qi] === i) input.checked = true;
        var span = document.createElement('span'); span.textContent = text;
        label.appendChild(input); label.appendChild(span); box.appendChild(label);
      });
      $('quiz-hint').hidden = true;
    };
    var showOnly = function (id) {
      ['quiz-start', 'quiz-box', 'quiz-result'].forEach(function (x) { $(x).hidden = x !== id; });
    };
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-quiz]');
      if (!b) return;
      var action = b.dataset.quiz;
      if (action === 'start') { qi = 0; answers = []; showOnly('quiz-box'); render(); return; }
      if (action === 'back') { if (qi > 0) { qi--; render(); } else showOnly('quiz-start'); return; }
      if (action === 'next') {
        var v = document.querySelector('input[name="q' + qi + '"]:checked');
        if (!v) { $('quiz-hint').hidden = false; return; }
        answers[qi] = Number(v.value);
        if (qi < questions.length - 1) { qi++; render(); return; }
        var counts = fields.map(function () { return 0; });
        answers.forEach(function (a) { counts[a]++; });
        var best = counts.indexOf(Math.max.apply(null, counts));
        setText('quiz-result-text', 'You may enjoy exploring ' + fields[best] + ' and related areas. Try a Foundation module and browse opportunities in this topic.');
        var link = $('quiz-result-link');
        if (link) link.href = link.dataset.base + '?topic=' + encodeURIComponent(fields[best]);
        showOnly('quiz-result');
      }
    });
  }

  window.OD = {
    clear: function () {
      if (!confirm('Delete your saved progress on this device?')) return;
      state = { modules: [], apps: [], outcomes: [] };
      try { localStorage.removeItem(KEY); } catch (e) {}
      updateAll();
    }
  };

  updateAll();
})();
