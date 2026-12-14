/* Responsible Technology Compass: the interactive tools.
   Everything readable is already in the HTML; this file adds the bearing, wheel views,
   walk-through, vendor tally, copy and CSV, decision record saving, copy and print, and the phone menu.
   Nothing typed into a tool leaves the browser: no request is ever made. */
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
    if (!keep) timers[el.id] = window.setTimeout(function () { el.textContent = ''; }, 5000);
  }
  function copyText(text, statusEl, okMsg, fallbackEl, besideEl) {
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
        if (fallbackEl) { fallbackEl.hidden = true; fallbackEl.textContent = ''; }
        say(statusEl, okMsg);
        if (besideEl) say(besideEl, okMsg);
      }, fallback);
    } else {
      fallback();
    }
  }
  // A file made in the browser from what is on the page; nothing is uploaded.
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
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formulas
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  // Text boxes grow with what is typed in them (a phone has no usable resize handle).
  function grow(el) {
    if (!el || el.tagName !== 'TEXTAREA' || !el.isConnected) return;
    el.style.height = 'auto';
    if (el.scrollHeight) el.style.height = (el.scrollHeight + 2) + 'px';
  }
  // The bearing handed from "Take a bearing" to the decision log form. It is written when the record link is clicked,
  // removed when the record reads it, and removed by any page of the site once it is older than five minutes or unreadable.
  var BEARING_KEY = 'compass:bearing';
  try {
    var oldBearing = window.localStorage.getItem(BEARING_KEY);
    if (oldBearing !== null) {
      var ob = null;
      try { ob = JSON.parse(oldBearing); } catch (x) { ob = null; }
      if (!ob || typeof ob.at !== 'number' || !(Date.now() - ob.at < 300000)) window.localStorage.removeItem(BEARING_KEY);
    }
  } catch (e) { /* storage blocked */ }
  function handBearing(e) {
    var a = e.target && e.target.closest ? e.target.closest('a[data-bearing-tier]') : null;
    if (!a) return;
    try {
      window.localStorage.setItem(BEARING_KEY, JSON.stringify({ tier: a.getAttribute('data-bearing-tier'), maori: a.getAttribute('data-bearing-maori'), at: Date.now() }));
    } catch (err) { /* storage blocked: the record opens without the bearing */ }
  }
  function storage(kind) {
    try { var s = window[kind]; var k = 'compass:test'; s.setItem(k, '1'); s.removeItem(k); return s; } catch (e) { return null; }
  }
  function isFull(e) { return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014); }
  // Read and write every named control of a form as one plain object.
  function readForm(form) {
    var o = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.type === 'submit' || el.type === 'button') return;
      if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; } else o[el.name] = el.value;
    });
    return o;
  }
  function writeForm(form, o) {
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.type === 'submit' || el.type === 'button') return;
      if (el.type === 'radio') el.checked = o[el.name] === el.value;
      else el.value = typeof o[el.name] === 'string' ? o[el.name] : '';
    });
  }
  function isEmpty(o) { return !Object.keys(o).some(function (k) { return o[k] && String(o[k]).trim(); }); }

  /* ---------- print ---------- */
  var openedForPrint = [];
  // Typed text prints in full as plain text (a text box would cut it off).
  function fillPrintValues() {
    $$('#log-form textarea, #log-form input[type="text"], #vendor-form textarea').forEach(function (el) {
      var pv = el.nextElementSibling;
      if (!pv || !pv.classList.contains('print-value')) {
        pv = document.createElement('div');
        pv.className = 'print-value';
        pv.setAttribute('aria-hidden', 'true');
        el.parentNode.insertBefore(pv, el.nextSibling);
      }
      pv.textContent = el.value || ' ';
    });
  }
  window.addEventListener('beforeprint', function () {
    $$('details:not([open])').forEach(function (d) { d.open = true; openedForPrint.push(d); });
    fillPrintValues();
    // an empty date box prints blank, not as dd/mm/yyyy
    $$('input[type="date"]').forEach(function (el) { el.classList.toggle('is-empty', !el.value); });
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

  /* ---------- the phone menu: Escape or a tap outside closes it ---------- */
  function initMenu() {
    var menu = $('.nav-menu');
    if (!menu) return;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) {
        menu.open = false;
        var s = menu.querySelector('summary');
        if (s) s.focus();
      }
    });
    document.addEventListener('click', function (e) {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
  }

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
    if (card) { card.addEventListener('click', handBearing); card.addEventListener('auxclick', handBearing); }
    var empty = $('#bearing-empty');
    var status = $('#bearing-status');
    var near = $('#bearing-near'); // the same short message under the buttons, for narrow screens
    var fb = $('#bearing-fallback');
    var C = D.triage.card;
    var state = { shown: false, preset: null, last: null, incomplete: false };

    function val(name) { var el = form.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : null; }
    function answers() { return { maori: val('maori'), std: val('std'), full: val('full'), client: val('client') }; }
    function setRadio(name, v) { $$('input[name="' + name + '"]', form).forEach(function (r) { r.checked = r.value === v; }); }
    function firstRadio(name) { return form.querySelector('input[name="' + name + '"]'); }
    function preset(id) { return (D.presets || []).filter(function (p) { return p.id === id; })[0] || null; }
    var lastUsed = null;
    // WCAG 2.4.11: the message at the foot of a narrow screen must not cover the control in use. If it would, the page scrolls the control clear of it.
    function clearOfNear(el) {
      if (!near || !el || !form.contains(el) || !near.textContent) return;
      var nr = near.getBoundingClientRect();
      if (!nr.height) return; // the message is not shown at this width
      var box = (el.closest('.opt') || el).getBoundingClientRect();
      var over = box.bottom + 8 - nr.top;
      if (over > 0 && box.top < nr.bottom) window.scrollBy(0, Math.ceil(over));
    }
    function tell(msg, keep) {
      say(status, msg, keep);
      say(near, msg, keep);
      window.setTimeout(function () {
        var a = document.activeElement;
        clearOfNear(a && form.contains(a) ? a : lastUsed);
      }, 90);
    }
    function untell() { hush(status); hush(near); }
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
      untell();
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
      // What to do next sits under the heading, so it is in view without scrolling the card.
      card.innerHTML =
        '<h3 id="bearing-heading" tabindex="-1">' + tierGlyph(r.level) + '<span>' + html(C.headerPrefix + ': ' + tier.name) +
        (ill ? ' <span class="ill">' + html(C.illustrative) + '</span>' : '') + '</span></h3>' +
        '<div class="bearing-next">' +
        '<p class="bearing-links"><a href="playbook.html#fill-in-a-record" data-bearing-tier="' + r.tier + '" data-bearing-maori="' + r.maori + '">' + html(C.startRecord) + '</a>' +
        '<a href="playbook.html#tier-' + r.tier + '">' + html(fill(C.openPlaybook, { tier: tier.name })) + '</a>' +
        '<a href="examples.html#' + D.examples[r.tier] + '">' + html(fill(C.seeExample, { tier: tier.name })) + '</a></p>' +
        '<div class="actions"><button type="button" class="btn btn-secondary" id="bearing-copy">' + html(C.copy) + '</button>' +
        '<button type="button" class="btn btn-secondary" data-print="bearing">' + html(C.print) + '</button>' +
        '<span class="copied-flag" id="bearing-copied" aria-hidden="true"></span></div></div>' +
        '<dl class="bearing-rows">' +
        row(C.why, list(why)) +
        row(C.buildUp, html(tier.adds)) +
        row(C.signs, html(tier.signs)) +
        row(C.review, html(tier.review)) +
        row(C.redLines, list(reds) + (r.held ? '<p>' + html(C.maoriRedMore) + ' <a href="tiriti.html#maori-red-lines">' + html('Read the red lines for Māori data') + '</a>.</p>' : '')) +
        row(C.maori, html(maoriLine)) +
        '</dl>';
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
      var boxCleared = val('client') && val('client') !== 'none' ? ' ' + C.presetClient : '';
      setRadio('client', 'none');
      state.preset = id;
      clearError('std');
      clearError('full');
      if (val('maori')) {
        setPrompt(null);
        take(true);
        if (state.shown) tell(fill(D.triage.presetDone, { label: p.label }) + boxCleared);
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
    form.addEventListener('focusin', function (e) {
      window.requestAnimationFrame(function () { clearOfNear(e.target); });
    });
    form.addEventListener('change', function (e) {
      var n = e.target.name;
      lastUsed = e.target;
      if (n === 'maori' || n === 'std' || n === 'full') {
        // Clear the marks on every question that no longer needs an answer (Involved alone is enough).
        var need = T.missing(answers());
        ['maori', 'std', 'full'].forEach(function (k) { if (k === n || need.indexOf(k) === -1) clearError(k); });
      }
      if (n === 'maori') setPrompt(null);
      // The client request does not change the example, so an illustrative example keeps its label.
      if (n === 'std' || n === 'full') state.preset = null;
      if (state.shown) {
        var r = T.bearing(answers());
        if (r.ready) {
          render(r);
          tell(C.changed + ' ' + C.headerPrefix + ': ' + D.tiers[r.tier].name + '.');
        } else {
          hideCard();
          r.missing.forEach(showError);
          state.incomplete = true;
          tell(C.incomplete, true);
        }
      } else if (state.incomplete) {
        // The answers are complete again: bring the bearing back, as it was updating before.
        var r2 = T.bearing(answers());
        if (r2.ready) {
          ['maori', 'std', 'full'].forEach(clearError);
          state.incomplete = false;
          render(r2);
          tell(C.changed + ' ' + C.headerPrefix + ': ' + D.tiers[r2.tier].name + '.');
        }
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
      copyText(text, status, C.copied, fb, $('#bearing-copied'));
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
    // A link from the examples page (index.html?preset=video#take-a-bearing). It runs after the browser's own
    // jump to the heading, so the focus it sets is kept, and the address loses the preset so a reload does not repeat it.
    var m = /[?&]preset=([\w-]+)/.exec(window.location.search);
    if (m) {
      var run = function () {
        window.setTimeout(function () {
          applyPreset(m[1]);
          try { window.history.replaceState(null, '', window.location.pathname + window.location.hash); } catch (e) { /* file:// */ }
        }, 0);
      };
      if (document.readyState === 'complete') run(); else window.addEventListener('load', run);
    }
  }

  /* ---------- the wheel: tier views and the walk-through ---------- */
  function initWheel() {
    var svg = $('svg.wheel');
    var views = $('#wheel-views');
    if (!svg || !views) return;
    var wc = $('.walk-controls');
    if (!D.model) { views.hidden = true; if (wc) wc.hidden = true; return; }
    var cap = $('#wheel-caption');
    views.addEventListener('change', function (e) {
      if (e.target.name !== 'wheel-view') return;
      svg.setAttribute('data-tier', e.target.value);
      cap.innerHTML = html(D.model.captions[e.target.value]);
    });
    // Back or a restored tab can bring back a checked view: keep the wheel in step with it.
    function syncView() {
      var on = views.querySelector('input[name="wheel-view"]:checked');
      var v = on ? on.value : 'none';
      svg.setAttribute('data-tier', v);
      if (cap && D.model.captions[v]) cap.innerHTML = html(D.model.captions[v]);
    }
    syncView();
    window.addEventListener('pageshow', syncView);

    var W = D.model.walk, stops = D.model.stops, n = stops.length;
    var prev = $('#walk-prev'), next = $('#walk-next'), st = $('#walk-status');
    if (!prev || !next || !wc) return;
    var parts = ['hub', 'triage', 'rings', 'wider', 'hub'];
    var at = 0;
    function wheelInView() {
      var b = svg.getBoundingClientRect(), bar = wc.getBoundingClientRect();
      return b.top >= 0 && b.bottom <= Math.min(window.innerHeight, bar.top + 1);
    }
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
      // While walking, the buttons and the stop text stay at the foot of the screen and the wheel is brought into view.
      wc.classList.toggle('is-walking', i > 0);
      if (i > 0) {
        if (!wheelInView()) svg.scrollIntoView({ block: 'start' });
      } else {
        wc.scrollIntoView({ block: 'nearest' });
      }
    }
    next.addEventListener('click', function () { go(at === n ? 0 : at + 1); });
    prev.addEventListener('click', function () { if (at > 1) go(at - 1); });
  }

  /* ---------- vendor questions ---------- */
  function initVendor() {
    var form = $('#vendor-form');
    if (!form) return;
    if (!D.vendor || !D.vendorText) { unavailable($('#vendor-block')); return; }
    var V = D.vendorText;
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
    var undo = $('#vendor-undo'), clr = $('#vendor-clear');
    var fbk = $('#vendor-fallback');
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
          html(V.owner + ': ' + (owner || V.notSet) + '. ' + V.date + ': ' + (date ? niceDate(date) : V.notSet) + '.') + '</span></li>');
      });
      var out = items.length ? items.join('') : '<li class="muted">' + html(V.followEmpty) + '</li>';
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
      var text = fill(V.tally, { main: main, mainTotal: total - maoriTotal, n: maoriArea, maori: maori, maoriTotal: maoriTotal });
      if (unsure) text += ' ' + fill(V.tallyUnsure, { n: unsure });
      if (no) text += ' ' + fill(V.tallyNo, { n: no });
      if (progress) progress.value = answered;
      tally.innerHTML = html(text);
      followups();
    }

    // Answers are kept for this browser tab only (sessionStorage), so a reload or Back keeps them; closing the tab ends them.
    var KEY = 'compass:vendor:v1';
    var store = storage('sessionStorage');
    var snapshot = null, timer = null, notKeptShown = false;
    function save() {
      if (!store) return;
      var o = readForm(form);
      try {
        if (isEmpty(o)) store.removeItem(KEY);
        else store.setItem(KEY, JSON.stringify({ v: 1, fields: o }));
        // A save that works takes back an earlier "not kept" message.
        if (notKeptShown) { hush(status); notKeptShown = false; }
      } catch (e) {
        if (isFull(e)) { try { store.removeItem(KEY); } catch (e2) { /* storage blocked */ } }
        say(status, V.notKept, true);
        notKeptShown = true;
      }
    }
    function restore() {
      if (!store) return false;
      var d = null;
      try { d = JSON.parse(store.getItem(KEY) || 'null'); } catch (e) { d = null; }
      if (d && d.v === 1 && d.fields && typeof d.fields === 'object') { writeForm(form, d.fields); return true; }
      try { store.removeItem(KEY); } catch (e) { /* storage blocked */ }
      return false;
    }
    function edited(e) {
      if (e && e.target && e.target.tagName === 'TEXTAREA') grow(e.target);
      // Undo stays offered after a clear: typing does not throw the old answers away.
      if (fbk) { fbk.hidden = true; fbk.textContent = ''; }
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { timer = null; save(); }, 300);
    }
    function flush() { if (timer === null) return; window.clearTimeout(timer); timer = null; save(); }
    function growAll() { $$('textarea', form).forEach(grow); }

    form.addEventListener('change', function (e) { if (/^vq-\d+$/.test(e.target.name)) update(); else followups(); edited(e); });
    form.addEventListener('input', function (e) { if (e.target.type !== 'radio') followups(); edited(e); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    if (!restore()) save(); // keep what the browser filled back in, if anything
    if (!store) say(status, V.notKept, true);
    update();
    growAll();
    window.addEventListener('pageshow', function (e) { if (e.persisted) { update(); growAll(); } });

    function noteText(i) { return field(i, 'note'); }
    var btn = $('#vendor-csv');
    if (btn) {
      btn.addEventListener('click', function () {
        var rows = [D.csv.cols];
        flat.forEach(function (x, i) {
          var a = ans(i);
          rows.push([x.area, x.q, a, noteText(i), a === 'Unsure' ? field(i, 'owner') : '', a === 'Unsure' ? field(i, 'date') : '']);
        });
        var text = String.fromCharCode(0xfeff) + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n';
        download(D.csv.answersFile, text, 'text/csv;charset=utf-8');
        say(status, fill(V.downloaded, { file: D.csv.answersFile }));
      });
    }
    var copyBtn = $('#vendor-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var lines = [V.copyTitle + ' · ' + D.title + ' · ' + today(), ''];
        var area = null;
        flat.forEach(function (x, i) {
          if (x.area !== area) { if (area !== null) lines.push(''); area = x.area; lines.push(x.area); }
          var a = ans(i), note = noteText(i);
          lines.push((i + 1) + '. ' + x.q + ' ' + (a || '—'));
          if (note) lines.push('   ' + V.noteLabel + ': ' + note.replace(/\r?\n/g, '\n   '));
          if (a === 'Unsure') {
            var owner = field(i, 'owner'), date = field(i, 'date');
            lines.push('   ' + V.owner + ': ' + (owner || V.notSet) + '. ' + V.date + ': ' + (date ? niceDate(date) : V.notSet) + '.');
          }
        });
        copyText(lines.join('\n'), status, V.copied, fbk);
      });
    }
    if (clr && undo) {
      clr.addEventListener('click', function () {
        var o = readForm(form);
        if (isEmpty(o)) { writeForm(form, {}); save(); update(); growAll(); say(status, V.alreadyEmpty); return; }
        writeForm(form, {});
        save();
        update();
        growAll();
        if (fbk) { fbk.hidden = true; fbk.textContent = ''; }
        snapshot = o;
        undo.hidden = false;
        say(status, V.cleared, true);
      });
      undo.addEventListener('click', function () {
        if (!snapshot) return;
        // Keep anything typed since the clear in places the old answers left empty.
        var cur = readForm(form);
        Object.keys(cur).forEach(function (k) { if (cur[k] && !snapshot[k]) snapshot[k] = cur[k]; });
        writeForm(form, snapshot);
        save();
        update();
        growAll();
        snapshot = null;
        undo.hidden = true;
        clr.focus();
        say(status, V.restored);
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
    window.addEventListener('scroll', function () { window.clearTimeout(timers.rail); timers.rail = window.setTimeout(queue, 120); }, { passive: true });
  }

  /* ---------- decision record ---------- */
  function initLog() {
    var form = $('#log-form');
    if (!form) return;
    if (!D.log) { unavailable(form); return; }
    var KEY = 'compass:log:v1';
    var saveEl = $('#log-save'), status = $('#log-status'), undo = $('#log-undo'), clear = $('#log-clear');
    var snapshot = null, timer = null, fbk = $('#log-fallback');
    var arrival = $('#log-arrival'); // says what a bearing's record link did, at the top of the form
    function arrived(msg) { say(arrival || status, msg, true); }
    function arrivalDone() { if (arrival) hush(arrival); }
    function hideFallback() { if (fbk) { fbk.hidden = true; fbk.textContent = ''; } }
    function stamp(d) { return fmt(d, { dateStyle: 'medium', timeStyle: 'short' }); }
    function read() { return readForm(form); }
    // Field 4 answered Involved or Unclear means the tier is Full (the same rule as the bearing tool), so Quick and Standard
    // cannot be chosen in field 5 and a record cannot be copied or downloaded with a lower tier.
    var tierSel = $('#log-f5'), tierLock = $('#log-f5-lock');
    function lockTier() {
      if (!tierSel) return;
      var m = $('input[name="f4-answer"]:checked', form);
      var held = !!m && (m.value === 'involved' || m.value === 'unclear');
      $$('option', tierSel).forEach(function (op) { if (op.value && op.value !== 'Full') op.disabled = held; });
      if (held && tierSel.value !== 'Full') tierSel.value = 'Full';
      if (tierLock) tierLock.hidden = !held;
    }
    function write(o) { writeForm(form, o); $$('textarea', form).forEach(grow); lockTier(); }
    function save() {
      var o = read();
      try {
        if (isEmpty(o)) { window.localStorage.removeItem(KEY); saveEl.textContent = D.log.empty; return; }
        window.localStorage.setItem(KEY, JSON.stringify({ v: 1, saved: new Date().toISOString(), fields: o }));
        saveEl.textContent = fill(D.log.saved, { time: stamp(new Date()) });
      } catch (e) {
        // A full store is not a blocked one: say so, and drop the older copy so it does not come back.
        var full = isFull(e);
        if (full) { try { window.localStorage.removeItem(KEY); } catch (e2) { /* storage blocked */ } }
        saveEl.textContent = full ? D.log.tooLong : D.log.blocked;
      }
    }
    var raw = null, d = null, had = false;
    try {
      raw = window.localStorage.getItem(KEY);
    } catch (e) {
      saveEl.textContent = D.log.blocked;
    }
    if (raw) {
      try { d = JSON.parse(raw); } catch (e) { d = null; }
      if (d && d.v === 1 && d.fields && typeof d.fields === 'object') {
        write(d.fields);
        had = !isEmpty(d.fields);
        var when = new Date(d.saved);
        saveEl.textContent = isNaN(when.getTime()) ? D.log.savedNoTime : fill(D.log.saved, { time: stamp(when) });
      } else {
        // Unreadable saved data: treat it as no record.
        try { window.localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
      }
    }
    $$('textarea', form).forEach(grow);
    // Arriving from a bearing: the bearing tool leaves the tier and the Māori data answer in this browser's storage when its
    // record link is used. They never go in the page address, so nothing a reader answers is sent to the web host.
    var handed = null;
    try {
      var rawBearing = window.localStorage.getItem(BEARING_KEY);
      if (rawBearing) {
        window.localStorage.removeItem(BEARING_KEY);
        var hb = JSON.parse(rawBearing);
        if (hb && window.location.hash === '#fill-in-a-record' && Date.now() - hb.at < 300000) handed = hb;
      }
    } catch (e3) { handed = null; }
    var mt = handed && /^(quick|standard|full)$/.test(handed.tier) ? [null, handed.tier] : null;
    var mm = handed && /^(involved|not|unclear)$/.test(handed.maori) ? [null, handed.maori] : null;
    if (mt || mm) {
      if (had) {
        arrived(D.log.fromBearingKept);
      } else {
        var o = read();
        if (mt) o.f5 = D.tiers[mt[1]] ? D.tiers[mt[1]].name : '';
        if (mm) o['f4-answer'] = mm[1];
        write(o);
        save();
        arrived(D.log.fromBearing);
      }
    }
    function edited(e) {
      if (e && e.target && e.target.tagName === 'TEXTAREA') grow(e.target);
      if (e && e.target && e.target.name === 'f4-answer') lockTier();
      // Undo stays offered after a clear: one keystroke must not throw the old record away.
      hideFallback();
      arrivalDone();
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
    // Another tab of this site saved or cleared the record: show its version here, so this tab does not write an old copy over it.
    // While this tab has unsaved typing (its timer is pending), its own save follows and wins, as before.
    window.addEventListener('storage', function (e) {
      if (e.key !== KEY || e.storageArea !== window.localStorage) return;
      if (timer !== null) return;
      var d2 = null;
      try { d2 = JSON.parse(e.newValue || 'null'); } catch (x) { d2 = null; }
      var ok = !!(d2 && d2.v === 1 && d2.fields && typeof d2.fields === 'object');
      write(ok ? d2.fields : {});
      arrivalDone();
      var when2 = ok ? new Date(d2.saved) : null;
      saveEl.textContent = !ok ? D.log.empty : isNaN(when2.getTime()) ? D.log.savedNoTime : fill(D.log.saved, { time: stamp(when2) });
    });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    function asText() {
      lockTier();
      var o = read();
      var lines = [D.log.copyTitle + ' · ' + D.title, ''];
      D.log.fields.forEach(function (f) {
        var v = (o['f' + f.n] || '').trim();
        if (f.n === 4) {
          var a = (D.log.f4Options.filter(function (x) { return x[0] === o['f4-answer']; })[0] || [null, ''])[1];
          v = [a, v].filter(Boolean).join('. ');
        }
        if (f.n === 5) v = [v, (o['f5-why'] || '').trim()].filter(Boolean).join(': ');
        lines.push(f.n + '. ' + f.label.charAt(0).toUpperCase() + f.label.slice(1) + ': ' + (v || '—'));
      });
      return lines.join('\n');
    }
    $('#log-copy').addEventListener('click', function () {
      copyText(asText(), status, D.log.copied, fbk);
    });
    var dl = $('#log-download');
    if (dl) {
      dl.addEventListener('click', function () {
        download(D.log.file, String.fromCharCode(0xfeff) + asText().replace(/\n/g, '\r\n') + '\r\n', 'text/plain;charset=utf-8');
        say(status, fill(D.log.downloaded, { file: D.log.file }));
      });
    }
    clear.addEventListener('click', function () {
      var o = read();
      // Spaces alone count as empty, but they are cleared too.
      if (isEmpty(o)) { write({}); save(); say(status, D.log.alreadyEmpty); return; }
      write({});
      save();
      hideFallback();
      arrivalDone();
      snapshot = o;
      undo.hidden = false;
      say(status, D.log.cleared + ' ' + D.log.undoHint, true);
    });
    undo.addEventListener('click', function () {
      if (!snapshot) return;
      // Keep anything typed since the clear in fields the old record left empty.
      var cur = read();
      Object.keys(cur).forEach(function (k) { if (cur[k] && String(cur[k]).trim() && !(snapshot[k] && String(snapshot[k]).trim())) snapshot[k] = cur[k]; });
      write(snapshot);
      save();
      snapshot = null;
      undo.hidden = true;
      clear.focus();
      say(status, D.log.restored);
    });
  }

  initMenu();
  initBearing();
  initWheel();
  initVendor();
  initLog();
  initRail();
})();
