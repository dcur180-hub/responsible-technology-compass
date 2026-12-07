/* Responsible Technology Compass: the interactive tools.
   Everything readable is already in the HTML; this file adds the bearing, wheel views,
   walk-through, vendor tally and CSV, decision record saving, copy and print. */
(function () {
  'use strict';

  var D = window.COMPASS || {};
  var T = window.CompassTriage;
  var root = document.documentElement;

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var MI = null;
  if (D.mi) {
    var terms = D.mi.slice().sort(function (a, b) { return b.length - a.length; })
      .map(function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    try { MI = new RegExp('(?<![\\p{L}])(' + terms.join('|') + ')(?![\\p{L}])', 'giu'); } catch (e) { MI = null; }
  }
  /** Plain text to HTML, with te reo Māori marked lang="mi". */
  function html(s) { var h = esc(s); return MI ? h.replace(MI, '<span lang="mi">$1</span>') : h; }
  function fill(tpl, map) { return String(tpl).replace(/\{(\w+)\}/g, function (m, k) { return map[k] != null ? map[k] : ''; }); }
  function fmt(date, opts) {
    try { return new Intl.DateTimeFormat('en-NZ', opts).format(date); } catch (e) { return date.toDateString(); }
  }
  function today() { return fmt(new Date(), { dateStyle: 'long' }); }

  // Controls that only work with JavaScript are hidden in the HTML until now.
  $$('[data-js]').forEach(function (el) { el.hidden = false; });
  // A tool whose data did not load: hide its controls again and show the static note instead.
  function unavailable(box) {
    if (!box) return;
    $$('[data-js]', box).forEach(function (el) { el.hidden = true; });
    var n = $('.tool-failed', box);
    if (n) n.hidden = false;
  }

  /* ---------- status messages, copy, download ---------- */
  var timers = {};
  // Empty a status line and cancel anything still queued for it.
  function hush(el) {
    if (!el) return;
    window.clearTimeout(timers[el.id]);
    window.clearTimeout(timers[el.id + ':show']);
    el.textContent = '';
  }
  function say(el, msg, keep) {
    if (!el) return;
    hush(el);
    timers[el.id + ':show'] = window.setTimeout(function () { el.innerHTML = html(msg); }, 50);
    if (!keep) timers[el.id] = window.setTimeout(function () { el.textContent = ''; }, 4000);
  }
  function copyText(text, statusEl, okMsg, fallbackEl) {
    function fallback() {
      if (!fallbackEl) return;
      fallbackEl.hidden = false;
      fallbackEl.innerHTML = '<label for="' + fallbackEl.id + '-text">' + html(D.tools.copyPrompt) + '</label><textarea id="' + fallbackEl.id + '-text" rows="8" readonly></textarea>';
      var ta = fallbackEl.querySelector('textarea');
      ta.value = text;
      ta.focus();
      ta.select();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (fallbackEl) fallbackEl.hidden = true;
        say(statusEl, okMsg);
      }, fallback);
    } else {
      fallback();
    }
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function csvCell(s) {
    s = String(s == null ? '' : s);
    if (/^[=+\-@\t]/.test(s)) s = "'" + s; // stop spreadsheet formulas
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /* ---------- print ---------- */
  var openedForPrint = [];
  function fillPrintValues() {
    $$('#log-form textarea, #log-form input[type="text"]').forEach(function (el) {
      var pv = el.nextElementSibling;
      if (!pv || !pv.classList.contains('print-value')) {
        pv = document.createElement('div');
        pv.className = 'print-value';
        el.parentNode.insertBefore(pv, el.nextSibling);
      }
      pv.textContent = el.value || ' ';
    });
  }
  window.addEventListener('beforeprint', function () {
    $$('details:not([open])').forEach(function (d) { d.open = true; openedForPrint.push(d); });
    fillPrintValues();
  });
  window.addEventListener('afterprint', function () {
    openedForPrint.forEach(function (d) { d.open = false; });
    openedForPrint = [];
    root.removeAttribute('data-print-mode');
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-print]') : null;
    if (!b) return;
    var mode = b.getAttribute('data-print');
    if (mode && mode !== 'page') root.setAttribute('data-print-mode', mode);
    else root.removeAttribute('data-print-mode');
    window.print();
  });

  /* ---------- take a bearing ---------- */
  function tierGlyph(level) {
    var rings = [[18, 3], [12.5, 2], [7, 1]];
    return '<svg class="tier-glyph" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false">' +
      rings.map(function (r) {
        var on = level >= r[1];
        return '<circle cx="20" cy="20" r="' + r[0] + '" fill="' + (on ? (r[1] === 3 ? '#0E676D' : r[1] === 2 ? '#8FCFD2' : '#C1F4F7') : '#FFFFFF') + '" stroke="#0B4F54" stroke-width="1.5"/>';
      }).join('') + '</svg>';
  }

  function initBearing() {
    var form = $('#bearing-form');
    if (!form) return;
    if (!T || !D.triage) { unavailable($('#bearing-section')); return; }
    var card = $('#bearing-result');
    var empty = $('#bearing-empty');
    var status = $('#bearing-status');
    var fb = $('#bearing-fallback');
    var C = D.triage.card;
    var state = { shown: false, preset: null, last: null, incomplete: false };

    function val(name) { var el = form.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : null; }
    function answers() { return { maori: val('maori'), std: val('std'), full: val('full'), client: form.elements.client.checked }; }
    function setRadio(name, v) { $$('input[name="' + name + '"]', form).forEach(function (r) { r.checked = r.value === v; }); }
    function firstRadio(name) { return form.querySelector('input[name="' + name + '"]'); }
    function preset(id) { return (D.presets || []).filter(function (p) { return p.id === id; })[0] || null; }
    function clearError(key) {
      var fs = $('#q-' + key), e = $('#err-' + key);
      fs.removeAttribute('aria-invalid');
      e.hidden = true;
      e.textContent = '';
    }
    function showError(key) {
      var fs = $('#q-' + key), e = $('#err-' + key);
      e.innerHTML = html(D.triage.errors[key]);
      e.hidden = false;
      fs.setAttribute('aria-invalid', 'true');
    }
    function setPrompt(msg) {
      var p = $('#prompt-maori');
      if (msg) { p.innerHTML = html(msg); p.hidden = false; } else { p.hidden = true; p.textContent = ''; }
    }
    function hideCard() {
      card.hidden = true;
      card.innerHTML = '';
      empty.hidden = false;
      state.shown = false;
      state.last = null;
      fb.hidden = true;
      fb.textContent = '';
    }
    function clearStatus() {
      state.incomplete = false;
      hush(status);
    }
    function list(items) { return '<ul>' + items.map(function (x) { return '<li>' + html(x) + '</li>'; }).join('') + '</ul>'; }
    function row(label, body) { return '<div><dt>' + html(label) + '</dt><dd>' + body + '</dd></div>'; }

    function render(r) {
      var tier = D.tiers[r.tier];
      var base = D.tiers[r.baseTier];
      var why = [];
      // An Unsure answer is not a confirmed trigger, so say what was answered.
      var a = answers();
      var onUnsure = (r.baseTier === 'full' && a.full === 'unsure') || (r.baseTier === 'standard' && a.std === 'unsure');
      var baseWhy = onUnsure ? C.whyUnsure[r.baseTier] : base.why;
      if (r.held) {
        why.push(C.raisedMaori);
        if (r.fullAnyway) why.push(baseWhy);
      } else {
        why.push(baseWhy);
        if (r.raisedByUnsure) why.push(C.raisedUnsure);
        if (r.raisedByClient) why.push(C.raisedClient);
      }
      if (r.clientCannot) why.push(C.clientCannot);
      var reds = D.redLines.slice();
      if (r.held) {
        D.maoriRedStart.forEach(function (x) { reds.push(C.maoriRedPrefix + ' “' + x + '”'); });
      }
      var p = preset(state.preset);
      var ill = p && p.illustrative && r.tier === 'full';
      var maoriLine = r.held ? C.maoriLines.held : C.maoriLines.clear;
      card.innerHTML =
        '<h3 id="bearing-heading" tabindex="-1">' + tierGlyph(r.level) + '<span>' + html(C.headerPrefix + ': ' + tier.name) +
        (ill ? ' <span class="ill">' + html(C.illustrative) + '</span>' : '') + '</span></h3>' +
        '<dl class="bearing-rows">' +
        row(C.why, list(why)) +
        row(C.buildUp, html(tier.adds)) +
        row(C.signs, html(tier.signs)) +
        row(C.review, html(tier.review)) +
        row(C.redLines, list(reds) + (r.held ? '<p>' + html(C.maoriRedMore) + ' <a href="tiriti.html#maori-red-lines">' + html('Read the red lines for Māori data') + '</a>.</p>' : '')) +
        row(C.maori, html(maoriLine)) +
        '</dl>' +
        '<p class="bearing-links"><a href="examples.html#' + D.examples[r.tier] + '">' + html(fill(C.seeExample, { tier: tier.name })) + '</a>' +
        '<a href="playbook.html#tier-' + r.tier + '">' + html(fill(C.openPlaybook, { tier: tier.name })) + '</a></p>' +
        '<div class="actions"><button type="button" class="btn btn-secondary" id="bearing-copy">' + html(C.copy) + '</button>' +
        '<button type="button" class="btn btn-secondary" data-print="bearing">' + html(C.print) + '</button></div>';
      card.setAttribute('data-tier', r.tier);
      card.hidden = false;
      empty.hidden = true;
      fb.hidden = true;
      state.shown = true;
      state.last = { r: r, tier: tier, why: why, reds: reds, maoriLine: maoriLine, ill: ill };
    }

    function take(moveFocus) {
      var r = T.bearing(answers());
      ['maori', 'std', 'full'].forEach(clearError);
      if (!r.ready) {
        r.missing.forEach(showError);
        hideCard();
        firstRadio(r.missing[0]).focus();
        return;
      }
      clearStatus();
      setPrompt(null);
      render(r);
      if (moveFocus) $('#bearing-heading').focus();
    }

    function applyPreset(id) {
      var p = preset(id);
      if (!p) return;
      setRadio('std', p.std);
      setRadio('full', p.full);
      var boxCleared = form.elements.client.checked ? ' ' + C.presetClient : '';
      form.elements.client.checked = false;
      state.preset = id;
      clearError('std');
      clearError('full');
      if (val('maori')) {
        setPrompt(null);
        take(true);
        if (state.shown) say(status, fill(D.triage.presetDone, { label: p.label }) + boxCleared);
      } else {
        hideCard();
        clearStatus();
        clearError('maori');
        setPrompt(fill(D.triage.presetPrompt, { label: p.label }) + boxCleared);
        firstRadio('maori').focus();
      }
    }

    form.addEventListener('submit', function (e) { e.preventDefault(); take(true); });
    // The button is disabled in the HTML so that the form can never submit without the handler above.
    var takeBtn = form.querySelector('button[type="submit"]');
    if (takeBtn) takeBtn.disabled = false;
    form.addEventListener('change', function (e) {
      var n = e.target.name;
      if (n === 'maori' || n === 'std' || n === 'full') clearError(n);
      if (n === 'maori') setPrompt(null);
      if (n === 'full' && (val('full') === 'yes' || val('full') === 'unsure')) clearError('std');
      // The client box does not change the example, so an illustrative example keeps its label.
      if (n === 'std' || n === 'full') state.preset = null;
      if (state.shown) {
        var r = T.bearing(answers());
        if (r.ready) {
          render(r);
          say(status, C.changed + ' ' + C.headerPrefix + ': ' + D.tiers[r.tier].name + '.');
        } else {
          hideCard();
          r.missing.forEach(showError);
          state.incomplete = true;
          say(status, C.incomplete, true);
        }
      } else if (state.incomplete && T.bearing(answers()).ready) {
        ['maori', 'std', 'full'].forEach(clearError);
        clearStatus();
      }
    });
    card.addEventListener('click', function (e) {
      if (!e.target.closest('#bearing-copy') || !state.last) return;
      var L = state.last;
      var map = {
        date: today(), tier: L.tier.name, ill: L.ill ? ' ' + C.illustrative : '',
        why: L.why.join(' '), adds: L.tier.adds, signs: L.tier.signs, review: L.tier.review,
        red: L.reds.join(' '), hold: L.maoriLine
      };
      var text = D.triage.copyTemplate.map(function (line) { return fill(line, map); }).join('\n');
      copyText(text, status, C.copied, fb);
    });
    $$('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () { applyPreset(b.getAttribute('data-preset')); });
    });
    var clearBtn = $('#bearing-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        form.reset();
        state.preset = null;
        ['maori', 'std', 'full'].forEach(clearError);
        setPrompt(null);
        hideCard();
        clearStatus();
        fb.hidden = true;
        firstRadio('maori').focus();
      });
    }
    var m = /[?&]preset=([\w-]+)/.exec(window.location.search);
    if (m) applyPreset(m[1]);
  }

  /* ---------- the wheel: tier views and the walk-through ---------- */
  function initWheel() {
    var svg = $('svg.wheel');
    var views = $('#wheel-views');
    if (!svg || !views) return;
    if (!D.model) { views.hidden = true; var wc = $('.walk-controls'); if (wc) wc.hidden = true; return; }
    var cap = $('#wheel-caption');
    views.addEventListener('change', function (e) {
      if (e.target.name !== 'wheel-view') return;
      svg.setAttribute('data-tier', e.target.value);
      cap.innerHTML = html(D.model.captions[e.target.value]);
    });

    var W = D.model.walk, stops = D.model.stops, n = stops.length;
    var prev = $('#walk-prev'), next = $('#walk-next'), st = $('#walk-status');
    var parts = ['hub', 'triage', 'rings', 'wider', 'hub'];
    var at = 0;
    function go(i) {
      at = i;
      $$('#walk-list > li').forEach(function (li, k) {
        if (k === i - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      });
      if (i) svg.setAttribute('data-walk', parts[i - 1]); else svg.removeAttribute('data-walk');
      var wasPrev = document.activeElement === prev;
      prev.disabled = i <= 1;
      if (wasPrev && prev.disabled) next.focus();
      next.textContent = i === 0 ? W.start : (i === n ? W.end : W.next);
      st.innerHTML = i ? html('Stop ' + i + ' of ' + n + ': ' + stops[i - 1].label + '. ' + stops[i - 1].text) : '';
    }
    if (prev && next) {
      next.addEventListener('click', function () { go(at === n ? 0 : at + 1); });
      prev.addEventListener('click', function () { if (at > 1) go(at - 1); });
    }
  }

  /* ---------- vendor questions ---------- */
  function initVendor() {
    var form = $('#vendor-form');
    if (!form) return;
    if (!D.vendor || !D.vendorText) { unavailable($('#vendor-block')); return; }
    var flat = [], maoriArea = 0;
    D.vendor.forEach(function (a, ai) {
      if (a.id === 'vendor-maori') maoriArea = ai + 1;
      a.questions.forEach(function (q) { flat.push({ area: a.area, q: q, maori: a.id === 'vendor-maori' }); });
    });
    var total = flat.length;
    var tally = $('#vendor-tally');
    var progress = $('#vendor-progress');
    var list = $('#vendor-followups');
    var status = $('#vendor-status');
    function ans(i) { var el = form.querySelector('input[name="vq-' + (i + 1) + '"]:checked'); return el ? el.value : ''; }
    function field(i, k) { var el = $('#vq-' + (i + 1) + '-' + k); return el ? el.value.trim() : ''; }
    function niceDate(v) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
      return m ? fmt(new Date(+m[1], +m[2] - 1, +m[3]), { dateStyle: 'medium' }) : v;
    }
    var shown = null;
    function followups() {
      var items = [];
      flat.forEach(function (x, i) {
        if (ans(i) !== 'Unsure') return;
        var owner = field(i, 'owner'), date = field(i, 'date');
        items.push('<li><a href="#vq-' + (i + 1) + '">' + html(x.area + ': ' + x.q) + '</a> <span class="muted">' +
          html(D.vendorText.owner + ': ' + (owner || D.vendorText.notSet) + '. ' + D.vendorText.date + ': ' + (date ? niceDate(date) : D.vendorText.notSet) + '.') + '</span></li>');
      });
      var out = items.length ? items.join('') : '<li class="muted">' + html(D.vendorText.followEmpty) + '</li>';
      // Rebuild only when something changed: a rebuild on blur would swallow a click on a link.
      if (out !== shown) { list.innerHTML = out; shown = out; }
    }
    function update() {
      var answered = 0, unsure = 0, no = 0, main = 0, maori = 0, maoriTotal = 0;
      flat.forEach(function (x, i) {
        var a = ans(i);
        if (a) answered++;
        if (x.maori) { maoriTotal++; if (a) maori++; } else if (a) main++;
        if (a === 'Unsure') unsure++;
        if (a === 'No') no++;
        var task = $('#vq-' + (i + 1) + '-task');
        if (task) task.hidden = a !== 'Unsure';
      });
      var V = D.vendorText;
      var text = fill(V.tally, { main: main, mainTotal: total - maoriTotal, n: maoriArea, maori: maori, maoriTotal: maoriTotal });
      if (unsure) text += ' ' + fill(V.tallyUnsure, { n: unsure });
      if (no) text += ' ' + fill(V.tallyNo, { n: no });
      if (progress) progress.value = answered;
      tally.innerHTML = html(text);
      followups();
    }
    form.addEventListener('change', function (e) { if (/^vq-\d+$/.test(e.target.name)) update(); else followups(); });
    form.addEventListener('input', function (e) { if (e.target.type !== 'radio') followups(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    // Count answers the browser filled back in (Back, a restored tab).
    update();
    window.addEventListener('pageshow', update);
    var btn = $('#vendor-csv');
    if (btn) {
      btn.addEventListener('click', function () {
        var rows = [D.csv.cols];
        flat.forEach(function (x, i) {
          var a = ans(i);
          rows.push([x.area, x.q, a, a === 'Unsure' ? field(i, 'owner') : '', a === 'Unsure' ? field(i, 'date') : '']);
        });
        var text = String.fromCharCode(0xfeff) + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
        download(D.csv.answersFile, text, 'text/csv;charset=utf-8');
        say(status, fill(D.vendorText.downloaded, { file: D.csv.answersFile }));
      });
    }
  }

  /* ---------- "On this page": highlight the current section ---------- */
  function initRail() {
    var rail = $('.rail');
    if (!rail || !('IntersectionObserver' in window)) return;
    var links = $$('ol a[href^="#"]', rail);
    var heads = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var idx = -1;
    function set(i) {
      if (i === idx) return;
      if (links[idx]) links[idx].removeAttribute('aria-current');
      idx = i;
      if (links[idx]) links[idx].setAttribute('aria-current', 'location');
    }
    // The current section is the last heading above a line 35% down the viewport.
    // Recomputed when a heading crosses that line, and after any scroll ends (jumps included).
    var queued = false;
    function update() {
      queued = false;
      var line = window.innerHeight * 0.35, i = -1;
      heads.forEach(function (h, k) { if (h && h.getBoundingClientRect().top < line) i = k; });
      set(i);
    }
    function queue() { if (!queued) { queued = true; window.requestAnimationFrame(update); } }
    var obs = new IntersectionObserver(queue, { rootMargin: '0px 0px -65% 0px' });
    heads.forEach(function (h) { if (h) obs.observe(h); });
    window.addEventListener('scrollend', queue, { passive: true });
  }

  /* ---------- decision record ---------- */
  function initLog() {
    var form = $('#log-form');
    if (!form) return;
    if (!D.log) { unavailable(form); return; }
    var KEY = 'compass:log:v1';
    var saveEl = $('#log-save'), status = $('#log-status'), undo = $('#log-undo'), clear = $('#log-clear');
    var snapshot = null, timer = null, fbk = $('#log-fallback');
    function hideFallback() { if (fbk) { fbk.hidden = true; fbk.textContent = ''; } }
    function stamp(d) { return fmt(d, { dateStyle: 'medium', timeStyle: 'short' }); }
    function read() {
      var o = {};
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name) return;
        if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.value;
      });
      return o;
    }
    function write(o) {
      Array.prototype.forEach.call(form.elements, function (el) {
        if (!el.name) return;
        if (el.type === 'radio') el.checked = o[el.name] === el.value;
        else el.value = typeof o[el.name] === 'string' ? o[el.name] : '';
      });
    }
    function isEmpty(o) { return !Object.keys(o).some(function (k) { return o[k] && String(o[k]).trim(); }); }
    function save() {
      var o = read();
      try {
        if (isEmpty(o)) { window.localStorage.removeItem(KEY); saveEl.textContent = D.log.empty; return; }
        window.localStorage.setItem(KEY, JSON.stringify({ v: 1, saved: new Date().toISOString(), fields: o }));
        saveEl.textContent = fill(D.log.saved, { time: stamp(new Date()) });
      } catch (e) {
        // A full store is not a blocked one: say so, and drop the older copy so it does not come back.
        var full = e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
        if (full) { try { window.localStorage.removeItem(KEY); } catch (e2) { /* storage blocked */ } }
        saveEl.textContent = full ? D.log.tooLong : D.log.blocked;
      }
    }
    var raw = null, d = null;
    try {
      raw = window.localStorage.getItem(KEY);
    } catch (e) {
      saveEl.textContent = D.log.blocked;
    }
    if (raw) {
      try { d = JSON.parse(raw); } catch (e) { d = null; }
      if (d && d.v === 1 && d.fields && typeof d.fields === 'object') {
        write(d.fields);
        var when = new Date(d.saved);
        saveEl.textContent = isNaN(when.getTime()) ? D.log.savedNoTime : fill(D.log.saved, { time: stamp(when) });
      } else {
        // Unreadable saved data: treat it as no record.
        try { window.localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
      }
    }
    function edited() {
      if (snapshot) hush(status);
      undo.hidden = true;
      snapshot = null;
      hideFallback();
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { timer = null; save(); }, 400);
    }
    // Save at once when the page is left or hidden, so the last words typed are kept.
    function flush() {
      if (timer === null) return;
      window.clearTimeout(timer);
      timer = null;
      save();
    }
    form.addEventListener('input', edited);
    form.addEventListener('change', edited);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    $('#log-copy').addEventListener('click', function () {
      var o = read();
      var lines = [D.log.copyTitle + ' · ' + D.title, ''];
      D.log.fields.forEach(function (f) {
        var v = o['f' + f.n] || '';
        if (f.n === 4) {
          var a = (D.log.f4Options.filter(function (x) { return x[0] === o['f4-answer']; })[0] || [null, ''])[1];
          v = [a, v].filter(Boolean).join('. ');
        }
        lines.push(f.n + '. ' + f.label.charAt(0).toUpperCase() + f.label.slice(1) + ': ' + (v || '—'));
      });
      copyText(lines.join('\n'), status, D.log.copied, $('#log-fallback'));
    });
    clear.addEventListener('click', function () {
      var o = read();
      if (isEmpty(o)) { say(status, D.log.alreadyEmpty); return; }
      write({});
      save();
      hideFallback();
      snapshot = o;
      undo.hidden = false;
      say(status, D.log.cleared + ' ' + D.log.undoHint, true);
    });
    undo.addEventListener('click', function () {
      if (!snapshot) return;
      write(snapshot);
      save();
      snapshot = null;
      undo.hidden = true;
      clear.focus();
      say(status, D.log.restored);
    });
  }

  initBearing();
  initWheel();
  initVendor();
  initLog();
  initRail();
})();
