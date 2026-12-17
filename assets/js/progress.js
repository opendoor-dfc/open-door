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
        s.read = s.read || {};
        return s;
      }
    } catch (e) {}
    return { modules: [], apps: [], outcomes: [], read: {} };
  }
  var state = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    updateAll();
  }

  function $(id) { return document.getElementById(id); }
  function setText(id, text) { var e = $(id); if (e) e.textContent = text; }

  // Fill a send-options block (_includes/send-options.html): webmail compose links, email app and copy.
  // Browsers cannot attach files to these links, so the person attaches proof files herself.
  var sendTexts = {};
  function prepareSend(prefix, subject, text) {
    var to = window.OD_EMAIL || '', enc = encodeURIComponent;
    sendTexts[prefix] = 'To: ' + to + '\nSubject: ' + subject + '\n\n' + text;
    $(prefix + '-gmail').href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + enc(to) + '&su=' + enc(subject) + '&body=' + enc(text);
    $(prefix + '-outlook').href = 'https://outlook.live.com/mail/0/deeplink/compose?to=' + enc(to) + '&subject=' + enc(subject) + '&body=' + enc(text);
    $(prefix + '-mailapp').href = 'mailto:' + to + '?subject=' + enc(subject) + '&body=' + enc(text);
    $(prefix + '-copied').hidden = true;
    $(prefix + '-send').hidden = false;
    $(prefix + '-send').scrollIntoView({ block: 'nearest' });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[id$="-copy"]');
    if (!b) return;
    var prefix = b.id.slice(0, -5);
    if (!sendTexts[prefix] || !navigator.clipboard) return;
    navigator.clipboard.writeText(sendTexts[prefix]).then(function () { $(prefix + '-copied').hidden = false; }, function () {});
  });
  function fileName(input) { return input && input.files && input.files[0] ? input.files[0].name : ''; }
  function today() { return new Date().toISOString().slice(0, 10); }

  // ---------- Progress and stamps ----------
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
    document.querySelectorAll('[data-module-status]').forEach(function (el) {
      var num = Number(el.dataset.moduleStatus);
      if (state.modules.indexOf(num) === -1) return;
      el.textContent = 'Completed ✓';
      el.classList.add('done');
      var link = document.querySelector('[data-module-link="' + num + '"]');
      if (link) { link.textContent = 'Review module'; link.classList.add('secondary'); }
    });
    renderPassport();
  }

  function renderPassport() {
    var log = $('passport-log');
    if (!log) return;
    var items = [];
    if (state.modules.length >= TOTAL) items.push('Foundation Certificate completed. Stamp 1 earned.');
    if (state.apps.length >= 5) items.push('Five applications submitted with evidence. Stamp 2 earned.');
    state.apps.forEach(function (a) {
      items.push('Applied: ' + (a.title || a.id) + (a.date ? ' on ' + a.date.slice(0, 10) : '') + ' (proof: ' + a.proof + ').');
    });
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

  // Opportunity buttons: Save, and Mark submitted, which sends proof to the team for review
  var proofDialog = $('proof-dialog'), proofFor = null;
  document.addEventListener('click', function (e) {
    var saveBtn = e.target.closest && e.target.closest('[data-save]');
    if (saveBtn) { alert('Saved in this prototype session. A live site would store this in your account.'); return; }
    var sub = e.target.closest && e.target.closest('[data-submit]');
    if (!sub || !proofDialog) return;
    var opp = sub.closest('.opp');
    proofFor = { id: sub.dataset.submit, title: opp ? opp.dataset.title : sub.dataset.submit };
    setText('pf-opp', proofFor.title);
    $('proof-form').reset();
    $('pf-hint').hidden = true;
    $('pf-actions').hidden = false;
    $('pf-done').hidden = true;
    $('pf-send').hidden = true;
    proofDialog.showModal();
  });
  if (proofDialog) {
    document.querySelectorAll('[data-proof-close]').forEach(function (b) { b.addEventListener('click', function () { proofDialog.close(); }); });
    proofDialog.addEventListener('click', function (e) { if (e.target === proofDialog) proofDialog.close(); });
    $('proof-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var file = fileName($('pf-file'));
      if (!file) { $('pf-hint').hidden = false; return; }
      $('pf-hint').hidden = true;
      // Nothing is saved here: proof only counts in the passport after the team has reviewed it.
      $('pf-actions').hidden = true;
      $('pf-done').hidden = false;
      var note = $('pf-note').value.trim();
      prepareSend('pf', 'Proof of application: ' + proofFor.title,
        'Opportunity: ' + proofFor.title + '\nSubmitted on: ' + today() + '\nProof file: ' + file + (note ? '\nNote: ' + note : '') + '\n\nMy proof is attached.');
    });
  }

  // Passport outcome form: file stays on the device, only its name is saved
  var form = $('outcome-form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('outcome-name').value.trim(), type = $('outcome-type').value, proof = fileName($('outcome-file'));
    if (!name || !proof) { $('outcome-hint').hidden = false; return; }
    $('outcome-hint').hidden = true;
    state.outcomes.push({ name: name, type: type, proof: proof, date: new Date().toISOString() });
    save();
    var label = type === 'received' ? 'I received an offer / selection' : 'I completed the opportunity';
    $('outcome-done').hidden = false;
    prepareSend('oc', 'Opportunity outcome: ' + name, 'Opportunity: ' + name + '\nOutcome: ' + label + '\nProof file: ' + proof + '\n\nMy proof is attached.');
    form.reset();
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
      prepareSend('sh', 'Opportunity for OPEN DOOR: ' + val('sh-title'), mailText);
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
    var intro = document.querySelector('.lead');
    var showOnly = function (id) {
      ['quiz-start', 'quiz-box', 'quiz-result'].forEach(function (x) { $(x).hidden = x !== id; });
      // The introduction above the quiz is not needed once the result is shown.
      if (intro) intro.hidden = id === 'quiz-result';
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
        // On a tie, the most recent answer among the tied areas decides.
        var top = Math.max.apply(null, counts), best = counts.indexOf(top);
        for (var k = answers.length - 1; k >= 0; k--) { if (counts[answers[k]] === top) { best = answers[k]; break; } }
        var texts = window.OD_QUIZ_TEXTS || [];
        setText('quiz-result-title', 'Your result: ' + fields[best]);
        setText('quiz-result-text', texts[best] || '');
        var link = $('quiz-result-link');
        if (link) {
          link.href = link.dataset.base + '?topic=' + encodeURIComponent(fields[best]);
          link.textContent = 'Explore ' + fields[best] + ' opportunities';
        }
        showOnly('quiz-result');
      }
    });
  }

  // ---------- Module pages: comic slides, lesson tasks, knowledge check ----------
  function slideIndex(box) { return Math.round(box.scrollLeft / Math.max(1, box.clientWidth)); }
  function updateCount(box) {
    var c = $(box.id + '-count');
    if (c) c.textContent = (slideIndex(box) + 1) + ' / ' + box.children.length;
    if (slideIndex(box) >= box.children.length - 1) markRead(Number(box.id.split('-')[1]));
  }
  // A comic counts as read once it has been clicked through to its last page.
  function readList() {
    var kc = window.OD_KC;
    if (!kc) return [];
    return state.read[kc.module] || (state.read[kc.module] = []);
  }
  function markRead(n) {
    var list = readList();
    if (!window.OD_KC || list.indexOf(n) !== -1) return;
    list.push(n);
    save();
    updateLock();
  }
  function updateLock() {
    var kc = window.OD_KC, form = $('kc-form');
    if (!kc || !form) return;
    var list = readList();
    document.querySelectorAll('[data-read]').forEach(function (el) { el.hidden = list.indexOf(Number(el.dataset.read)) === -1; });
    var done = kc.comics.filter(function (n) { return list.indexOf(n) !== -1; }).length;
    var open = done >= kc.comics.length || state.modules.indexOf(kc.module) !== -1;
    form.hidden = !open;
    $('kc-locked').hidden = open;
    setText('kc-read-count', done + ' of ' + kc.comics.length + ' comics read.');
  }
  updateLock();
  document.querySelectorAll('.slides').forEach(function (box) {
    var t;
    box.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(function () { updateCount(box); }, 80); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var i = slideIndex(box) + (e.key === 'ArrowRight' ? 1 : -1);
        box.scrollTo({ left: Math.max(0, Math.min(box.children.length - 1, i)) * box.clientWidth, behavior: 'smooth' });
      }
    });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-slide]');
    if (!b) return;
    var box = $(b.dataset.target);
    var i = Math.max(0, Math.min(box.children.length - 1, slideIndex(box) + Number(b.dataset.slide)));
    box.scrollTo({ left: i * box.clientWidth, behavior: 'smooth' });
  });

  document.querySelectorAll('form.task').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var n = f.dataset.task, text = $('task-' + n + '-text').value.trim(), name = $('task-' + n + '-name').value.trim();
      if (!text) { $('task-' + n + '-hint').hidden = false; return; }
      $('task-' + n + '-hint').hidden = true;
      prepareSend('t' + n, f.dataset.module + ', Lesson ' + n + ' task',
        (name ? 'Name: ' + name + '\n' : '') + 'Lesson: ' + f.dataset.lesson + '\nDate: ' + today() + '\n\nMy answer:\n' + text);
    });
  });

  var kc = window.OD_KC, kcForm = $('kc-form');
  if (kc && kcForm) {
    var kcDone = function () {
      var box = $('kc-result');
      box.textContent = '';
      var p = document.createElement('p');
      p.innerHTML = '<strong>Module ' + kc.module + ' completed.</strong> You passed the knowledge check. Your progress is saved on this device.';
      box.appendChild(p);
      box.hidden = false;
    };
    if (state.modules.indexOf(kc.module) !== -1) kcDone();
    kcForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var picked = kc.answers.map(function (_, i) {
        var r = kcForm.querySelector('input[name="kc-' + (i + 1) + '"]:checked');
        return r ? Number(r.value) : null;
      });
      if (picked.indexOf(null) !== -1) { $('kc-hint').hidden = false; return; }
      $('kc-hint').hidden = true;
      var score = 0;
      kcForm.querySelectorAll('fieldset').forEach(function (fs, i) {
        var ok = picked[i] === kc.answers[i];
        if (ok) score++;
        fs.classList.toggle('kc-wrong', !ok);
      });
      var box = $('kc-result');
      if (score >= kc.pass) {
        if (state.modules.indexOf(kc.module) === -1) { state.modules.push(kc.module); save(); }
        kcDone();
        box.firstChild.insertAdjacentHTML('afterbegin', '<span>' + score + ' of ' + kc.answers.length + ' correct. </span>');
      } else {
        box.innerHTML = '<p><strong>' + score + ' of ' + kc.answers.length + ' correct.</strong> You need ' + kc.pass +
          ' to pass. The questions marked in red need another look. Revisit the lessons and try again.</p>';
        box.hidden = false;
      }
      box.scrollIntoView({ block: 'nearest' });
    });
  }

  window.OD = {
    clear: function () {
      if (!confirm('Delete your saved progress on this device?')) return;
      state = { modules: [], apps: [], outcomes: [], read: {} };
      try { localStorage.removeItem(KEY); } catch (e) {}
      updateAll();
    }
  };

  updateAll();
})();
