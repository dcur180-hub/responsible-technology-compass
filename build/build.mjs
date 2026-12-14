// Builds every page of the site from src/content.json. Node built-ins only.
// Run from anywhere; from the folder that holds index.html: node build/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { htmlToDocx } from './docx.mjs';
import { figSystems, figAskDo, figTreeTier, figTreeOutcome } from './model-figures.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = JSON.parse(fs.readFileSync(path.join(SITE, 'src', 'content.json'), 'utf8'));
const X = C.exports;
const EXPORT_KEY = { 'compass.html': 'framework', 'model.html': 'model', 'playbook.html': 'playbook' };

/* ---------- text helpers ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MI_RE = new RegExp('(?<![\\p{L}])(' + [...C.mi].sort((a, b) => b.length - a.length).map(reEsc).join('|') + ')(?![\\p{L}])', 'giu');
const mi = (html) => html.replace(MI_RE, '<span lang="mi">$1</span>');
const links = (html) => html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, txt, href) => `<a href="${href}">${txt}</a>`);
const nbsp = (html) => html.replace(/\b(SDGs?|Article|Figure|target|indicator|field|fields|Fig\.) (\d)/g, '$1&nbsp;$2');
// A token such as {fig:ewaste} at the end of a sentence becomes " (Figure 19)" in the report (FIGREF on) and is dropped everywhere else.
let FIGREF = false;
const FIGTOK = /\s*\{fig:([a-z]+)\}/g;
const figRefs = (s) => String(s == null ? '' : s).replace(FIGTOK, (m, k) => {
  if (!FIGNUM[k]) throw new Error('Unknown figure token {fig:' + k + '}');
  return FIGREF ? ` (Figure ${FIGNUM[k]})` : '';
});
/** Text to HTML: figure tokens, escape, te reo spans, [links](href), non-breaking spaces. Link addresses are set aside first, so a te reo word in a URL is never wrapped. */
const t = (s) => {
  const hrefs = [];
  const kept = esc(figRefs(s)).replace(/\]\(([^)\s]+)\)/g, (m, href) => `](\u0000${hrefs.push(href) - 1}\u0000)`);
  return nbsp(links(mi(kept).replace(/\u0000(\d+)\u0000/g, (m, i) => hrefs[+i])));
};
const plain = (s) => figRefs(s).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const attr = (s) => esc(plain(s));
const cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const stripTags = (h) => h.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/* ---------- headings and ids ---------- */
let IDS = new Set();
const slug = (s) => stripTags(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function uid(want) {
  let id = want, i = 2;
  while (IDS.has(id)) id = want + '-' + i++;
  IDS.add(id);
  return id;
}
function h(level, text, id, extra = '') {
  const inner = typeof text === 'string' ? t(text) : text.html;
  const hid = uid(id || slug(inner));
  return `<h${level} id="${hid}"${extra}>${inner}</h${level}>`;
}
const P = (s, cls) => `<p${cls ? ` class="${cls}"` : ''}>${t(s)}</p>`;
const UL = (items, cls) => `<ul${cls ? ` class="${cls}"` : ''}>${items.map((i) => `<li>${t(i)}</li>`).join('')}</ul>`;
const OL = (items, cls) => `<ol${cls ? ` class="${cls}"` : ''}>${items.map((i) => `<li>${t(i)}</li>`).join('')}</ol>`;
const chip = (s, cls = '') => `<span class="chip${cls ? ' ' + cls : ''}">${t(s)}</span>`;
const sources = (s) => `<p class="sources"><span class="sources-label">Sources:</span> ${t(s)}</p>`;
const tiritiStatus = () => `<p class="status-line" id="${uid('tiriti-status')}">${chip(C.chips.tiriti, 'chip-tiriti')} <span>${t("Status of the Māori data content.")}</span></p>`;
// Elsewhere the Māori data chip links to that status line, which says who reviewed the content and what is pending.
const tiritiChip = () => `<a href="tiriti.html#tiriti-status">${chip(C.chips.tiriti, 'chip-tiriti')}</a>`;

/* ---------- figures ---------- */
const FIG_ORDER = ['instrument', 'method', 'north', 'gains', 'trigger', 'card', 'wheel', 'systems', 'askdo', 'treetier', 'treeoutcome', 'track', 'gate', 'record', 'thread', 'compare', 'caught', 'ledger', 'ewaste', 'footprint', 'horizon'];
const FIGNUM = Object.fromEntries(FIG_ORDER.map((k, i) => [k, i + 1]));
// A print page numbers its own figures from 1 (set by buildPrint); everywhere else uses the report's numbers.
let FIGSEQ = null;
function figure(key, inner, cls = '') {
  const f = C.figures[key];
  const n = FIGSEQ ? (FIGSEQ.get(key) ?? FIGSEQ.set(key, FIGSEQ.size + 1).get(key)) : FIGNUM[key];
  // The team's own drawings carry no source line (8 Dec); a note (e.g. "illustrative") can stand in its place.
  const src = f.source ? (/^(Drawing|Source|Facts|Inspired)/.test(f.source) ? f.source : 'Source: ' + f.source) : (f.note || '');
  const id = uid('fig-' + key);
  return `<figure class="fig${cls ? ' ' + cls : ''}" id="${id}" aria-labelledby="${id}-cap">
<div class="fig-body">${inner}</div>
<figcaption id="${id}-cap"><span class="fig-num">Figure&nbsp;${n}.</span> <span class="fig-title">${t(f.title)}.</span> ${t(f.caption)}${src ? ` <span class="fig-source">${t(src)}</span>` : ''}</figcaption>
</figure>`;
}

/* ---------- tables (stack into labelled rows on small screens) ---------- */
function table({ caption, cols, rows, cls = '', captionHidden = false, rowIds = [] }) {
  const cid = uid('tbl-' + slug(caption).slice(0, 40));
  const head = cols.map((c) => `<th scope="col" role="columnheader">${t(c)}</th>`).join('');
  const body = rows.map((r, ri) => {
    const cells = r.map((cell, i) => {
      const o = typeof cell === 'object' && cell !== null ? cell : { html: cell };
      const label = o.label != null ? o.label : cols[i];
      const span = o.colspan ? ` colspan="${o.colspan}"` : '';
      if (i === 0) return `<th scope="row" role="rowheader" data-label="${attr(label)}"${span}>${o.html}</th>`;
      return `<td role="cell" data-label="${attr(label)}"${span}>${o.html}</td>`;
    }).join('');
    const rid = rowIds[ri] ? ` id="${uid(rowIds[ri])}"` : '';
    return `<tr role="row"${rid}>${cells}</tr>`;
  }).join('\n');
  return `<table class="stack${cls ? ' ' + cls : ''}" role="table" aria-labelledby="${cid}">
<caption id="${cid}"${captionHidden ? ' class="visually-hidden"' : ''}>${t(caption)}</caption>
<thead role="rowgroup"><tr role="row">${head}</tr></thead>
<tbody role="rowgroup">
${body}
</tbody></table>`;
}

/* ---------- SVG geometry ---------- */
const r1 = (n) => Math.round(n * 10) / 10;
const polar = (cx, cy, r, deg) => { const a = (deg - 90) * Math.PI / 180; return [r1(cx + r * Math.cos(a)), r1(cy + r * Math.sin(a))]; };
function sector(cx, cy, ra, rb, a0, a1) {
  const p0 = polar(cx, cy, rb, a0), p1 = polar(cx, cy, rb, a1), p2 = polar(cx, cy, ra, a1), p3 = polar(cx, cy, ra, a0);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${p0} A${rb} ${rb} 0 ${large} 1 ${p1} L${p2} A${ra} ${ra} 0 ${large} 0 ${p3}Z`.replace(/,/g, ' ');
}
function arc(cx, cy, r, a0, a1, reverse) {
  const large = a1 - a0 > 180 ? 1 : 0;
  const s = reverse ? polar(cx, cy, r, a1) : polar(cx, cy, r, a0);
  const e = reverse ? polar(cx, cy, r, a0) : polar(cx, cy, r, a1);
  return `M${s} A${r} ${r} 0 ${large} ${reverse ? 0 : 1} ${e}`.replace(/,/g, ' ');
}
const SERIF = 'Charter, &quot;Bitstream Charter&quot;, &quot;Sitka Text&quot;, Cambria, Georgia, serif';
const SANS = 'system-ui, -apple-system, &quot;Segoe UI&quot;, &quot;Noto Sans&quot;, &quot;Helvetica Neue&quot;, Arial, sans-serif';

/** The Visual Compass Model wheel: hub, ring A (core), ring B (sub), ring C (wider system). */
function wheelSVG() {
  const cx = 340, cy = 372, HUB = 92, A = [96, 170], B = [170, 232], Cr = [232, 300];
  const core = C.dimensions.filter((d) => d.kind === 'core');
  const sub = C.dimensions.filter((d) => d.kind === 'sub');
  const defs = [];
  const label = (ring, i, a, span, rm, fs, text, cls = '') => {
    const lower = Math.cos(a * Math.PI / 180) < -0.01;
    const r = lower ? rm + fs * 0.34 : rm - fs * 0.34;
    const pid = `wp-${ring}-${i}${cls ? '-' + cls : ''}`;
    defs.push(`<path id="${pid}" d="${arc(cx, cy, r, a - span / 2, a + span / 2, lower)}"/>`);
    return `<text class="wl wl-${ring}${cls ? ' ' + cls : ''}" font-size="${fs}"><textPath href="#${pid}" startOffset="50%" text-anchor="middle">${t(text)}</textPath></text>`;
  };
  const ringGroup = (ring, items, [ra, rb], fs, names) => items.map((d, i) => {
    const span = 360 / items.length;
    const a = d.angle != null ? d.angle : i * span;
    const rm = (ra + rb) / 2;
    const path = `<path class="ws ws-${ring}" d="${sector(cx, cy, ra, rb, a - span / 2, a + span / 2)}" fill="#F1F4F3" stroke="#FFFFFF" stroke-width="3"/>`;
    let lbl;
    if (ring === 'b') lbl = label(ring, i, a, span, rm, 17, names(d), 'lbl-long') + label(ring, i, a, span, rm, 26, d.code, 'lbl-short');
    else lbl = label(ring, i, a, span, rm, fs, names(d));
    return path + lbl;
  }).join('');
  const wider = C.wider.map((w, i) => ({ name: w, angle: i * 72 }));
  const g = `
<g class="wg wg-c">${ringGroup('c', wider, Cr, 24, (d) => d.name)}</g>
<g class="wg wg-b">${ringGroup('b', sub, B, 17, (d) => d.name)}</g>
<g class="wg wg-a">${ringGroup('a', core, A, 24, (d) => d.name)}</g>
<g class="wg wg-hub">
<circle cx="${cx}" cy="${cy}" r="${HUB}" fill="#0B4F54"/>
<text class="wh lbl-long" x="${cx}" y="${cy - 22}" text-anchor="middle" font-size="20" font-weight="700" fill="#FFFFFF">${t(C.model.centre[0])}</text>
<text class="wh lbl-long" x="${cx}" y="${cy + 2}" text-anchor="middle" font-size="20" font-weight="700" fill="#FFFFFF">${t(C.model.centre[1])}</text>
<text class="wh lbl-long" x="${cx}" y="${cy + 30}" text-anchor="middle" font-size="15" fill="#FFFFFF">${t(C.model.centreSub.toLowerCase())}</text>
<text class="wh lbl-short" x="${cx}" y="${cy + 9}" text-anchor="middle" font-size="27" font-weight="700" fill="#FFFFFF">Decision</text>
</g>
<g class="wg wg-north">
<path d="M${cx - 13} ${cy - Cr[1] - 6} L${cx} ${cy - Cr[1] - 30} L${cx + 13} ${cy - Cr[1] - 6}Z" fill="#EAD046" stroke="#0B4F54" stroke-width="2"/>
<text x="${cx}" y="${cy - Cr[1] - 42}" text-anchor="middle" font-size="24" font-weight="700" fill="#0B4F54">${t(C.model.startLabel)}</text>
</g>`;
  return `<svg class="wheel" data-tier="none" viewBox="0 0 680 680" width="680" height="680" role="img" aria-labelledby="wheel-svg-title wheel-svg-desc" font-family="${SANS}" xmlns="http://www.w3.org/2000/svg">
<title id="wheel-svg-title">The Visual Compass Model wheel</title>
<desc id="wheel-svg-desc">At the centre, the technology decision, including option zero. Ring A holds the four core dimensions: People, Purpose, Planet and Privacy. Ring B holds the six sub-dimensions: Equity, Accountability, Security, Accessibility, Governance and Transparency. Ring C is the wider system: People, Suppliers, Data, Energy and Environment. A marker at the top reads: Start: option zero.</desc>
<defs>${defs.join('')}<pattern id="wheel-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#EAF5F5"/><rect width="3" height="10" fill="#A9D7D9"/></pattern></defs>
${g}
</svg>`;
}

/** Key to the two-letter codes ring B shows on a phone. */
const wheelKey = () => `<p class="wheel-key">${C.dimensions.filter((d) => d.kind === 'sub').map((d) => `<span>${d.code} ${t(d.name)}</span>`).join(' · ')}</p>`;

/** Word wrap for SVG text. */
function wrap(s, n) {
  const words = s.split(' '); const lines = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > n) { lines.push(cur.trim()); cur = w; } else cur += ' ' + w; }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

/** The compass card: a printable reference card (also served as a downloadable SVG file). */
function cardSVG() {
  const W = 640, cx = 320, cy = 300, R = 150;
  const parts = [];
  parts.push(`<rect width="${W}" height="HEIGHT" fill="#FFFFFF"/>`);
  parts.push(`<rect x="1" y="1" width="${W - 2}" height="HEIGHT2" fill="none" stroke="#0B4F54" stroke-width="2"/>`);
  parts.push(`<text x="40" y="56" font-family="${SERIF}" font-size="28" font-weight="700" fill="#0B4F54">The compass card</text>`);
  parts.push(`<text x="40" y="84" font-size="15" fill="#44546A">Responsible Technology Compass · ten dimensions and twenty decisions</text>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="#F1F4F3" stroke="#138B92" stroke-width="2"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="62" fill="#0B4F54"/>`);
  parts.push(`<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="16" font-weight="700" fill="#FFFFFF">The decision</text>`);
  parts.push(`<text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="12" fill="#FFFFFF">including option zero</text>`);
  const core = C.dimensions.filter((d) => d.kind === 'core');
  const sub = C.dimensions.filter((d) => d.kind === 'sub');
  for (const d of sub) {
    const [x, y] = polar(cx, cy, 106, d.angle);
    parts.push(`<circle cx="${x}" cy="${y}" r="21" fill="#FFFFFF" stroke="#138B92" stroke-width="1.5"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#0B4F54">${d.code}</text>`);
  }
  for (const d of core) {
    const [x, y] = polar(cx, cy, R, d.angle);
    parts.push(`<circle cx="${x}" cy="${y}" r="7" fill="#0B4F54"/>`);
    const [lx, ly] = polar(cx, cy, R + 22, d.angle);
    const anchor = d.angle === 90 ? 'start' : d.angle === 270 ? 'end' : 'middle';
    const dy = d.angle === 0 ? -2 : d.angle === 180 ? 16 : 6;
    parts.push(`<text x="${lx}" y="${r1(ly + dy)}" text-anchor="${anchor}" font-size="17" font-weight="700" fill="#0B4F54">${d.code} ${t(d.name)}</text>`);
  }
  let y = cy + R + 72;
  const heading = (title) => {
    parts.push(`<text x="40" y="${y}" font-family="${SERIF}" font-size="19" font-weight="700" fill="#0B4F54">${title}</text>`);
    y += 12;
    parts.push(`<line x1="40" x2="${W - 40}" y1="${y}" y2="${y}" stroke="#C9D6D5" stroke-width="1"/>`);
    y += 28;
  };
  // Items packed into lines of at most n characters, joined by a middle dot; an item is never split unless it is longer than a line.
  const pack = (items, n) => {
    const out = []; let cur = '';
    for (const it of items) {
      const next = cur ? cur + ' · ' + it : it;
      if (cur && next.length > n) { out.push(cur); cur = it; } else cur = next;
    }
    if (cur) out.push(cur);
    return out.flatMap((ln) => (ln.length > n ? wrap(ln, n) : [ln]));
  };
  const row = (code, name, lines) => {
    parts.push(`<text x="40" y="${y}" font-size="16" font-weight="700" fill="#0B4F54">${code}</text>`);
    parts.push(`<text x="80" y="${y}" font-size="16" font-weight="700" fill="#1D2B2F">${t(name)}</text>`);
    lines.forEach((ln, i) => parts.push(`<text x="210" y="${y + i * 21}" font-size="15" fill="#1D2B2F">${t(ln)}</text>`));
    y += Math.max(1, lines.length) * 21 + 14;
  };
  heading('Core dimensions and their decisions');
  for (const d of core) row(d.code, d.name, pack(d.decisions.map((x) => x.name), 46));
  y += 18;
  heading('Sub-dimensions');
  for (const d of sub) { parts.push(`<text x="40" y="${y}" font-size="16" font-weight="700" fill="#0B4F54">${d.code}</text><text x="80" y="${y}" font-size="16" font-weight="700" fill="#1D2B2F">${t(d.name)}</text>`); y += 26; }
  parts.push(`<text x="40" y="${y + 4}" font-size="15" fill="#1D2B2F">${t(C.compass.cardSubLine)}</text>`);
  y += 46;
  parts.push(`<text x="40" y="${y}" font-size="13" fill="#44546A">Future17 Team 20 for Proxima Consulting · ${C.meta.date}.</text>`);
  parts.push(`<text x="40" y="${y + 18}" font-size="13" fill="#44546A">${t(C.compass.note)}</text>`);
  const H = y + 50;
  const body = parts.join('\n').replace('HEIGHT2', H - 2).replace('HEIGHT', H);
  return { H, svg: (attrs) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${SANS}" xmlns="http://www.w3.org/2000/svg"${attrs}>\n<title>The compass card (${esc(C.meta.svgTitle)})</title>\n${body}\n</svg>\n` };
}

/* ---------- figures: content ---------- */
const figInstrument = () => figure('instrument', `<dl class="trio">
<div><dt>The Compass Framework</dt><dd>The reference card: ten dimensions, with five decisions for each core dimension.</dd></div>
<div><dt>The Visual Compass Model</dt><dd>The wheel: a triage first, then how deep the checks go.</dd></div>
<div><dt>The Implementation Playbook</dt><dd>The procedure and its record: five steps, three tiers, one decision log.</dd></div>
</dl>`);
const figMethod = () => figure('method', `<ol class="flowline">
<li><strong>The compass</strong> asks the questions</li>
<li><strong>The wheel</strong> shows how deep to go</li>
<li><strong>The playbook</strong> decides and records</li>
<li><strong>The review</strong> brings you back</li>
</ol>`);
const figNorth = () => figure('north', `<div class="north">
<svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true" focusable="false"><circle cx="60" cy="64" r="46" fill="none" stroke="#138B92" stroke-width="2"/><path d="M60 22 L69 64 L51 64Z" fill="#EAD046" stroke="#0B4F54" stroke-width="2"/><path d="M60 106 L69 64 L51 64Z" fill="#FFFFFF" stroke="#0B4F54" stroke-width="2"/><text x="60" y="14" text-anchor="middle" font-size="14" font-weight="700" fill="#0B4F54" font-family="${SANS}">N</text></svg>
<dl><div><dt>North</dt><dd>Option zero: keep, repair, reuse or do nothing. It is the first option in every decision.</dd></div>
<div><dt>Every other direction</dt><dd>Buy, trial, renew or change. Each has to earn it.</dd></div></dl>
</div>`);
const figGains = () => figure('gains', `<dl class="trio">
<div><dt>Who gains</dt><dd>Inside and outside the organisation.</dd></div>
<div><dt>Who carries the cost or risk</dt><dd>Inside and outside the organisation.</dd></div>
<div><dt>Costs shifted elsewhere</dt><dd>Checked again at Review, against the baseline.</dd></div>
</dl>`);
const figTrigger = () => figure('trigger', `<div class="flow">
<p class="flow-start">${t(C.tiriti.flow.trigger)}</p>
<div class="flow-branches">
<div class="flow-branch flow-held"><p class="flow-label"><svg class="icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><rect x="3" y="2" width="3.5" height="12" fill="currentColor"/><rect x="9.5" y="2" width="3.5" height="12" fill="currentColor"/></svg> ${t(C.tiriti.flow.heldLabel)}</p><p>${t(C.tiriti.flow.held)}</p></div>
<div class="flow-branch flow-clear"><p class="flow-label"><svg class="icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M2 8.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4"/></svg> ${t(C.tiriti.flow.clearLabel)}</p><p>${t(C.tiriti.flow.clear)}</p></div>
</div></div>`);
const figCard = () => figure('card', `<img class="card-img" src="assets/${C.svgFiles.card}" width="640" height="${CARD.H}" alt="The compass card: a dial with the four core dimensions at north, east, south and west and the six sub-dimensions inside it, followed by the names of each core dimension’s five decisions and the six sub-dimensions, which apply across every core dimension. This page sets out the same content in full.">`, 'fig-card');
const figWheel = (mode) => figure('wheel', wheelSVG() + wheelKey() + (mode === 'page' ? `<p class="wheel-caption" id="wheel-caption" aria-live="polite">${t(C.model.captions.none)}</p>` : ''), 'fig-wheel');
const MH = { esc, t };
const figModelSystems = () => figure('systems', figSystems(C.model, MH, C), 'fig-model');
const figModelAskDo = () => figure('askdo', figAskDo(C.model, MH, C), 'fig-model');
const figModelTreeTier = () => figure('treetier', figTreeTier(C.model, MH, C), 'fig-model');
const figModelTreeOutcome = () => figure('treeoutcome', figTreeOutcome(C.model, MH, C), 'fig-model');
function figTrack() {
  const steps = C.playbook.steps;
  const tiers = ['quick', 'standard', 'full'];
  const rows = steps.map((s) => {
    const cells = tiers.map((k) => C.playbook.laneCells[k][s.name]);
    const head = { html: `<strong>${t(s.name)}</strong>` + (s.name === 'Respond' ? `<span class="cell-note">Red lines first (stop)</span>` : '') };
    if (cells.every((c) => c === cells[0])) {
      const first = s.text.split('. ')[0];
      const txt = cells[0] ? cells[0] : first.charAt(0).toLowerCase() + first.slice(1);
      return [head, { html: `${t(C.playbook.everyTier)} ${t(txt.replace(/\.?$/, '.'))}`, colspan: 3, label: '' }];
    }
    return [head, ...cells.map((c) => (c ? t(cap1(c)) + '.' : `<span class="muted">${t(C.playbook.baseCell)}</span>`))];
  });
  return figure('track', table({ caption: 'The track: what each tier does at each step', cols: ['Step', 'Quick', 'Standard', 'Full'], rows, captionHidden: true, cls: 'track' }));
}
const figGate = () => figure('gate', `<div class="gate">
<div><p class="gate-head">${t(C.playbook.gateCheck)}</p>${OL(C.playbook.gates.map(cap1))}<p class="gate-stop"><svg class="icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 1h6l4 4v6l-4 4H5l-4-4V5z" fill="currentColor"/></svg> ${t(C.playbook.gateStop)}</p></div>
<div><p class="gate-head">${t(C.playbook.gateDecide)}</p>${UL(C.playbook.outcomes, 'outcomes')}</div>
</div>`);
function figRecord() {
  const items = C.playbook.logFields.map((f) => `<li><span class="field-label">${t(cap1(f.label))}</span>${f.chip ? ' ' + tiritiChip() : ''}${f.note ? `<span class="field-note">${chip(C.chips.openQuestion, 'chip-open')} ${t(f.note)}</span>` : ''}</li>`).join('');
  return figure('record', `<ol class="fields">${items}</ol><p class="stamp-note"><span class="stamp">${t(C.playbook.stamp)}</span> ${t(C.playbook.stampCaption)}</p>`);
}
function figCompare() {
  const m = C.examples;
  const cols = ['', 'Quick', 'Standard', 'Full (illustrative)'];
  const rows = m.matrixRows.map((label, i) => [
    { html: `<strong>${t(label)}</strong>`, label: '' },
    ...['quick', 'standard', 'full'].map((k, j) => {
      const v = m.matrixCells[k][i];
      return { html: t(cap1(v)), label: cols[j + 1] };
    })
  ]);
  return figure('compare', table({ caption: 'Three decisions compared', cols: ['Field', ...cols.slice(1)], rows, captionHidden: true, cls: 'compare' }));
}
function figThread() {
  const th = C.examples.thread;
  return figure('thread', `<ol class="thread">${th.stops.map(([name, text], i) => `<li><p class="thread-head"><span class="thread-n">${String(i + 1).padStart(2, '0')}</span> ${t(name)}</p><p>${t(text)}</p></li>`).join('')}</ol>`);
}
function figCaught() {
  const cs = C.caseStudy;
  return figure('caught', `<div class="caught">
<div><p class="part-head">${t(cs.happenedHeading)} <span class="muted">(${t(cs.happenedNote.replace(/\.$/, '').toLowerCase())})</span></p>${OL(cs.happened)}</div>
<div><p class="part-head">${t(cs.caughtHeading)} <span class="muted">(${t(cs.caughtNote.replace(/\.$/, '').toLowerCase())})</span></p><ul>${cs.caught.map((c) => `<li><strong>${t(c.label)}.</strong> ${t(c.text)} <span class="muted">${t(c.status)}</span></li>`).join('')}</ul></div>
</div>`);
}
function figLedger() {
  const s = C.sdg;
  const rows = s.rows.map((r) => [
    { html: `<strong>${t(r.target)}</strong> <span class="goal-tag">${t(r.goal === 'g12' ? 'SDG 12' : 'SDG 9')}</span><span class="cell-note">${t(cap1(r.text))}</span>` },
    t(cap1(r.indicator)),
    `${t(cap1(r.link))} <span class="cell-link"><a href="${r.linkTo}">${t(cap1(r.linkLabel))}<span class="visually-hidden"> for target ${esc(r.target)}</span></a></span>`,
    t(cap1(r.measure))
  ]);
  return figure('ledger', table({ caption: 'From target to measure', cols: s.cols, rows, captionHidden: true, cls: 'ledger' }));
}
const bar = (pct) => `<svg class="bar" viewBox="0 0 100 6" preserveAspectRatio="none" width="100%" height="24" aria-hidden="true" focusable="false"><rect width="100" height="6" fill="#DDE5E3"/><rect width="${pct}" height="6" fill="#0E676D"/></svg>`;
const figEwaste = () => figure('ewaste', `<p class="bar-intro">${t(C.sdg.ewaste.total)}</p>${bar(C.sdg.ewaste.pct)}
<ul class="bar-key"><li><span class="key key-on" aria-hidden="true"></span>${t(C.sdg.ewaste.label)}</li><li><span class="key key-off" aria-hidden="true"></span>${t(cap1(C.sdg.ewaste.rest))}</li></ul>`);
const figFootprint = () => figure('footprint', `<p class="bar-intro">${t(C.sdg.footprintAxis)}:</p>${C.sdg.footprint.map((f) => `<p class="bar-label">${t(f.label)}</p>${bar(f.pct)}`).join('')}`);
function figHorizon() {
  const n = C.next;
  return figure('horizon', `<ol class="timeline">${n.timeline.map((x) => `<li><time datetime="${x.iso}">${t(x.date)}</time> <span>${t(x.text)}</span></li>`).join('')}</ol>
<p class="horizon-head">After each decision, the review cadences the playbook already contains:</p>
<ul class="horizon">${n.horizon.map((x) => `<li><strong>${t(x.label)}:</strong> ${t(x.text)}</li>`).join('')}</ul>`);
}

/* ---------- section renderers (L = heading level for subsections) ---------- */
const split = (on, text, figs) => on ? `<div class="split"><div class="split-text">${text}</div><div class="split-figs">${figs}</div></div>` : text + figs;
function rSummary(opt = {}) {
  const H = C.home;
  return split(opt.split, H.summary.map((p) => P(p)).join('\n') +
    P(H.summaryRecsLead) + OL(C.next.recs.map((r) => r.title), 'recs-short') + P(H.summaryRecsMore),
    figInstrument() + figMethod()) + sources(C.sources.perSection.summary);
}
function rWhy(L, opt = {}) {
  const w = C.home.why, px = w.proxima, cs = w.cases;
  return split(opt.split, w.intro.map((p) => P(p)).join('') +
    h(L, w.asksHeading, 'what-proxima-asked-for') + UL(w.asks) +
    `<blockquote class="pull"><p>${t('‘' + w.quote.text + '’')}</p><footer>${t(w.quote.attribution)}</footer></blockquote>` +
    w.facts.map((p) => P(p)).join('') + P(w.closing),
    figNorth() + figGains()) + sources(C.sources.perSection.why) +
    h(L, px.heading, 'proxima-and-where-the-compass-fits') + px.text.map((p) => P(p)).join('') +
    P(px.tableNote) +
    table({ caption: px.tableCaption, cols: px.cols, rows: px.rows.map((r) => [{ html: `<strong>${t(r.service)}</strong> (${t(r.examples)})` }, t(r.part), t(r.why)]) }) +
    sources(px.sources) +
    h(L, cs.heading, 'when-technology-decisions-go-wrong') +
    table({ caption: cs.heading, cols: cs.cols, rows: cs.rows.map((r) => [{ html: `<strong>${t(r.name)}</strong><br><span class="muted">${t(r.where)}</span>` }, t(r.what), t(r.check)]), captionHidden: true }) +
    P(cs.closing) + sources(cs.sources);
}
function rTiriti(L) {
  const s = C.tiriti;
  const found = s.found.map((f) => h(L, f.label) + f.text.map((p) => P(p)).join('')).join('');
  return P(s.renameNote, 'note') + tiritiStatus() + P(s.review, 'review-note') +
    h(L, 'The Māori data trigger', 'maori-data-trigger') +
    P(s.triggerLead) + `<blockquote class="pull trigger"><p>${t(s.trigger)}</p></blockquote>` + P(s.triggerRule) + figTrigger() +
    found +
    h(L, s.partners.heading, 'maori-partners') + P(s.partners.intro) + UL(s.partners.items) +
    h(L, s.tapu.heading, 'who-decides-tapu') + s.tapu.text.map((p) => P(p)).join('') +
    h(L, s.articlesHeading, 'articles') +
    table({ caption: s.articlesHeading, cols: s.articlesCols, rows: s.articles.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, t(r[1]), t(r[2])]), captionHidden: true }) +
    P(s.articlesNote, 'note') +
    h(L, s.dimsHeading, 'dimension-statements') +
    table({ caption: s.dimsHeading, cols: s.dimsCols, rows: s.dims.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, t(r[1]), t(r[2])]), captionHidden: true }) +
    `<section class="block" aria-labelledby="maori-data-example">` + h(L, s.example.heading, 'maori-data-example') + P(s.example.intro) +
    h(L + 1, s.example.hypoHeading, 'maori-example-decision') +
    `<p class="kicker">${chip(C.chips.illustrative)}</p>` + P(s.example.hypoLead) +
    `<ol class="steps-plain">${s.example.steps.map(([a, b]) => `<li><strong>${t(a)}:</strong> ${t(b)}</li>`).join('')}</ol>` +
    h(L + 1, s.example.precedentHeading, 'maori-example-precedent') + s.example.precedent.map((p) => P(p)).join('') +
    sources(s.example.sources) + `</section>` +
    h(L, s.maoriRed.heading, 'maori-red-lines') +
    P(s.maoriRed.startLabel) + UL(s.maoriRed.start, 'redlines') +
    P(s.maoriRed.proposedLabel) + UL(s.maoriRed.proposed, 'redlines') +
    h(L, s.wrong.heading, 'when-things-go-wrong') + P(s.wrong.intro) +
    `<ol class="steps-plain">${s.wrong.steps.map(([a, b]) => `<li><strong>${t(a)}:</strong> ${t(b)}</li>`).join('')}</ol>` + P(s.wrong.note, 'note') +
    h(L, s.checklist.heading, 'maori-data-checklist') + P(s.checklist.intro) +
    table({ caption: s.checklist.heading, cols: s.checklist.cols, rows: s.checklist.rows.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, t(r[1]), t(r[2])]), captionHidden: true }) +
    h(L, 'Names', 'names') + P(s.names) +
    sources(C.sources.perSection.tiriti);
}
// design choices: one card per choice; the table roles keep the semantics when the rows are laid out as cards
const choicesBlock = (L, x, id, withSources = true) => h(L, x.heading, id) + P(x.intro) +
  table({ caption: x.caption, cols: x.cols, rows: x.rows.map((r) => [{ html: t(r[0]) }, ...r.slice(1).map(t)]), cls: 'choices', captionHidden: true }) + (withSources ? sources(x.sources) : '');
function rCompass(L, opt = {}) {
  const s = C.compass;
  // the print deliverable is the framework document as it stands; the page and the report add the presentation's questions, the worked checks and the design choices
  const extras = opt.extras !== false;
  const core = C.dimensions.filter((d) => d.kind === 'core');
  const sub = C.dimensions.filter((d) => d.kind === 'sub');
  const anchor = (d) => 'dim-' + d.code.toLowerCase();
  const codeCell = (d) => ({ html: `<a href="#${anchor(d)}"><strong>${d.code}</strong></a>` });
  const coreRows = core.map((d) => [codeCell(d), { html: t(d.name) + (extras && d.question ? `<br><span class="dim-q">${t(d.question)}</span>` : '') }, t(d.description[0]), t(d.sdgs.map((x) => x.target).join(', '))]);
  const subRows = sub.map((d) => [codeCell(d), t(d.name), t(d.definition)]);
  const lensFor = (d) => C.tiriti.dims.find((r) => r[0] === d.name);
  const block = (d) => {
    const hid = slug(d.code + ' ' + d.name);
    const sdgRows = d.sdgs.map((x) => [{ html: `<strong>${t(x.target)}</strong> (${t(x.goal)})` }, t(x.text)]);
    const lens = lensFor(d);
    return `<section class="block dim-block" id="${uid(anchor(d))}" aria-labelledby="${hid}">` + h(L + 1, `${d.code} ${d.name}`, hid) +
      (extras && d.question ? `<p class="dim-question">${t(d.question)}</p>` : '') +
      d.description.map((p) => P(p)).join('') +
      (lens ? `<div class="lens-box"><p class="part-head">${t(s.lensHead)}</p><p>${t(lens[1])}</p><p><em>${t(lens[2])}</em></p></div>` : '') +
      `<p class="part-head">${t(s.sdgHeading)}</p>` +
      table({ caption: `${d.name}: ${s.sdgHeading.toLowerCase().replace('sdgs', 'SDGs')}`, cols: s.sdgCols, rows: sdgRows, captionHidden: true, cls: 'dim-sdgs' }) +
      `<p class="part-head">${t(s.decisionsLead)}</p>` +
      `<dl class="rings decisions">${d.decisions.map((x) => `<div class="decision" id="${uid(x.code.toLowerCase())}"><dt>${t(x.name)} <span class="muted">(${x.code})</span></dt><dd>${t(x.text)}</dd></div>`).join('')}</dl>` +
      sources(d.sources.map((x) => x.title).join('; ')) + `</section>`;
  };
  const card = '<div class="card-block">' + h(L, 'The compass card', 'compass-card') + P(s.cardNote) + figCard() +
    `<p><a class="btn btn-secondary" href="assets/${C.svgFiles.card}" download="${C.svgFiles.card}">${t(s.download)}</a></p></div>`;
  return P(s.standfirst, 'lede') + (extras ? card : '') +
    h(L, s.rationaleHeading, 'rationale') +
    s.rationale.map((r) => h(L + 1, r.label, 'rationale-' + slug(r.label)) + r.text.map((p) => P(p)).join('')).join('') +
    sources(s.rationaleSources) + P(s.lens) +
    h(L, 'Ten dimensions', 'dimensions') +
    table({ caption: s.coreTableCaption, cols: s.coreTableCols, rows: coreRows, cls: 'dim-summary' }) +
    table({ caption: s.subTableCaption, cols: s.subTableCols, rows: subRows, cls: 'dim-summary' }) +
    P(s.note, 'note') + (extras ? P(s.questionNote, 'note') : '') +
    h(L, s.coreHeading, 'core-dimensions') + core.map(block).join('') +
    h(L, s.subHeading, 'sub-dimensions') + P(s.subIntro) +
    `<dl class="rings definitions">${sub.map((d) => `<div class="definition" id="${uid(anchor(d))}"><dt>${t(d.name)} <span class="muted">(${d.code})</span></dt><dd>${t(d.definition)}</dd></div>`).join('')}</dl>` + sources(s.subSources) +
    (extras ? h(L + 1, s.subChecks.heading, 'sub-dimensions-at-work') + P(s.subChecks.intro) +
      table({ caption: s.subChecks.caption, cols: s.subChecks.cols, rows: s.subChecks.rows.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, t(r[1])]), cls: 'sub-checks' }) +
      P(s.subChecks.example) + sources(s.subChecks.sources) +
      choicesBlock(L, s.choices, 'framework-design-choices', false) : card) +
    // with the design choices, their sources join the section's line, so the section ends with one sources line
    sources(extras ? s.choices.sources.replace(/\.$/, '') + '; ' + C.sources.perSection.compass : C.sources.perSection.compass);
}
function rTriageStatic(L) {
  const q = C.triage;
  return `<ol class="questions">${q.questions.map((x) => `<li><strong>${t(x.legend)}.</strong> ${t(x.text)} <span class="muted">(${x.options.map((o) => o[1]).join(', ')})</span></li>`).join('')}</ol>` +
    `<p>${t(q.clientHigher)} <span class="muted">(${q.clientOptions.map((o) => t(o[1])).join(', ')})</span></p>` +
    h(L + 1, q.rulesHeading) + OL(q.rules, 'rules');
}
function rModel(L, mode) {
  const s = C.model;
  const views = mode === 'page' ? `<fieldset class="views" id="wheel-views" data-js hidden><legend>${t(s.viewHeading)}</legend>
<p class="hint">${t(s.viewIntro)}</p>
<div class="options">${s.views.map(([v, l], i) => `<label class="opt"><input type="radio" name="wheel-view" value="${v}"${i === 0 ? ' checked' : ''}> ${t(l)}</label>`).join('')}</div></fieldset>` : '';
  const fills = table({ caption: s.fillsHeading, cols: s.fillsCols, rows: s.fills.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, ...r.slice(1).map(t)]) });
  const walkCtl = mode === 'page' ? `<div class="walk-controls" data-js hidden>
<button type="button" class="btn btn-secondary" id="walk-prev" disabled>${t(s.walk.prev)}</button>
<button type="button" class="btn" id="walk-next">${t(s.walk.start)}</button>
<p class="walk-status" id="walk-status" role="status"></p></div>` : '';
  return P(s.standfirst, 'lede') +
    `<div class="lens-box"><p class="part-head">${t(s.lensLabel)}</p><p>${t(s.lens)}</p></div>` +
    (s.standfirstMore && s.whyHeading ? h(L, s.whyHeading, 'why-three-views') + s.standfirstMore.map((x) => P(x)).join('') : '') +
    `<section class="block model-block" aria-labelledby="model-1">` + h(L, s.m1.heading, 'model-1') + P(s.m1.intro) + P(s.m1.working[mode]) +
    `<div class="wheel-layout">${figWheel(mode)}<div class="wheel-side">${views}` +
    h(L + 1, 'Three rings', 'three-rings') + `<dl class="rings">${s.rings.map((r) => `<div><dt>${t(r.name)}</dt><dd>${t(r.text)}</dd></div>`).join('')}</dl></div></div>` +
    h(L + 1, 'Triage first', 'triage-first') +
    P('Before anything else, a short triage sets how deep the checks go. The Māori data trigger comes first; the next two questions set the tier. The tier then sets how many rings you work through.') +
    rTriageStatic(L + 1) + fills +
    (mode === 'page' ? `<p><a class="btn" href="index.html#take-a-bearing">${t(s.triageLink)}</a></p>` : P(C.report.toolNotes.bearing, 'note')) +
    h(L + 1, s.walk.heading, 'walk-through') + P(s.walk.intro) +
    `<ol class="walk" id="walk-list">${s.walk.stops.map((x, i) => `<li id="walk-stop-${i + 1}"><strong>${t(x.label)}.</strong> ${t(x.text)}</li>`).join('')}</ol>` + walkCtl +
    (mode === 'report' ? P(C.report.toolNotes.wheel, 'note') : '') + `</section>` +
    `<section class="block model-block" aria-labelledby="model-2">` + h(L, s.m2.heading, 'model-2') + s.m2.intro.map((p) => P(p)).join('') +
    figModelSystems() + P(s.m2.askdoIntro, 'keep-next') + figModelAskDo() + `</section>` +
    `<section class="block model-block" aria-labelledby="model-3">` + h(L, s.m3.heading, 'model-3') + P(s.m3.intro) +
    figModelTreeTier() + figModelTreeOutcome() + P(s.m3.outcomeNote) + P(s.m3.bearing[mode]) +
    h(L + 1, s.m3.workedHeading, 'one-decision-through-the-tree') + P(s.m3.workedIntro) +
    `<ol class="worked-path">${s.m3.worked.map(([k, v]) => `<li><strong>${t(k)}.</strong> ${t(v)}</li>`).join('')}</ol>` + P(s.m3.workedLink) + `</section>` +
    h(L, 'Borrowed patterns and an open question', 'patterns') + P(s.patterns) +
    `<p>${chip(C.chips.openQuestion, 'chip-open')} ${t(s.openQuestion)}</p>` +
    sources(C.sources.perSection.model);
}
function rVendorStatic(L) {
  const p = C.playbook;
  return C.vendor.map((a) => h(L + 1, a.area, a.id) +
    (a.note ? P(a.note, 'note') : '') +
    `<ol class="vq-static">${a.questions.map((q) => `<li>${t(q)} <span class="answer-boxes" aria-hidden="true">${p.vendorAnswers.map((x) => `<span>☐ ${esc(x)}</span>`).join(' ')}</span></li>`).join('')}</ol>` +
    `<p class="tags">${t(p.tagsLabel)} ${t(a.tags.join(', '))}</p>`).join('');
}
function rVendorForm(L) {
  const p = C.playbook;
  let qi = 0;
  const areas = C.vendor.map((a, ai) => {
    const qs = a.questions.map((q) => {
      qi++;
      const n = qi;
      return `<fieldset class="vq" id="vq-${n}" data-q="${n}">
<legend><span class="vq-n">${n}.</span> ${t(q)}</legend>
<div class="options">${p.vendorAnswers.map((ans) => `<label class="opt"><input type="radio" name="vq-${n}" value="${esc(ans)}"> ${esc(ans)}</label>`).join('')}</div>
<div class="vq-note"><label for="vq-${n}-note">${t(p.vendorNoteLabel)} <span class="muted">${t(p.vendorOptional)}</span></label><textarea id="vq-${n}-note" name="vq-${n}-note" rows="1"></textarea></div>
<div class="task" id="vq-${n}-task" hidden><p class="task-head">${t(p.taskIntro)}</p>
<div class="task-fields"><label for="vq-${n}-owner">${t(p.taskOwner)}</label><input type="text" id="vq-${n}-owner" name="vq-${n}-owner" placeholder="e.g. IT manager…">
<label for="vq-${n}-date">${t(p.taskDate)}</label><input type="date" id="vq-${n}-date" name="vq-${n}-date"></div></div>
</fieldset>`;
    }).join('');
    return `<section class="vendor-area" aria-labelledby="${a.id}"><div class="area-head"><p class="area-count">Area ${ai + 1} of ${C.vendor.length} · ${a.questions.length} question${a.questions.length === 1 ? '' : 's'}</p>` + h(L + 1, a.area, a.id) + (a.note ? P(a.note, 'note') : '') + `<p class="tags">${t(p.tagsLabel)} ${t(a.tags.join(', '))}</p></div><div class="area-qs">` + qs + `</div></section>`;
  }).join('');
  return `<form id="vendor-form" class="tool" action="#vendor-questions" novalidate>
<button type="submit" disabled hidden></button>
<noscript><p class="note">${t(p.vendorNoscript)}</p></noscript>
<p class="note tool-failed" hidden>${t(C.tools.failed)}</p>
<div class="tally-bar" data-js hidden><p class="tally" id="vendor-tally" role="status"></p><progress id="vendor-progress" max="${qi}" value="0" aria-hidden="true" data-js hidden></progress></div>
${areas}
</form>
<div class="tool-after"><div data-js hidden>` +
    h(L + 1, p.followHeading, 'follow-up-tasks') +
    `<ul id="vendor-followups" class="followups"><li class="muted">${t(p.followEmpty)}</li></ul></div>
<div class="actions">
<button type="button" class="btn" id="vendor-csv" data-js hidden>${t(p.csvAnswers)}</button>
<a class="btn btn-secondary" href="assets/${C.csv.file}" download="${C.csv.file}">${t(p.csvBlank)}</a>
<button type="button" class="btn btn-secondary" id="vendor-copy" data-js hidden>${t(p.vendorCopy)}</button>
<button type="button" class="btn btn-secondary" data-print="vendor" data-js hidden>${t(p.printChecklist)}</button>
<button type="button" class="btn btn-secondary" id="vendor-clear" data-js hidden>${t(p.vendorClear)}</button>
<button type="button" class="btn btn-secondary" id="vendor-undo" hidden>${t(p.vendorUndo)}</button>
</div>
<p class="action-status" id="vendor-status" role="status"></p>
<div class="copy-fallback" id="vendor-fallback" hidden></div></div>`;
}
function rLogForm(L) {
  const p = C.playbook;
  const f = p.logFields;
  const field = (x) => {
    const id = `log-f${x.n}`;
    const lbl = `<span class="field-n">${x.n}.</span> ${t(cap1(x.label))}`;
    if (x.n === 4) {
      return `<fieldset class="log-field log-f4"><legend>${lbl} ${tiritiChip()}</legend>
<div class="options">${C.triage.questions[0].options.map(([v, l]) => `<label class="opt"><input type="radio" name="f4-answer" value="${v}"> ${t(l)}</label>`).join('')}</div>
<label for="${id}">${t('Rights holders, permission given at each step, and how credit and compensation are handled')}</label>
<textarea id="${id}" name="f4" rows="3" autocomplete="off"></textarea></fieldset>`;
    }
    if (x.n === 5) {
      return `<div class="log-field log-f5"><label for="${id}">${lbl}</label><select id="${id}" name="f5" autocomplete="off" aria-describedby="${id}-lock"><option value="">Choose a tier</option>${['Quick', 'Standard', 'Full'].map((v) => `<option>${v}</option>`).join('')}</select>
<p class="hint" id="${id}-lock" hidden>${t(p.formF5Locked)}</p>
<label for="${id}-why" class="sub-label">${t(p.formF5Why)}</label>
<textarea id="${id}-why" name="f5-why" rows="2" autocomplete="off"></textarea></div>`;
    }
    const help = x.note ? `<p class="hint" id="${id}-hint">${chip(C.chips.openQuestion, 'chip-open')} ${t(x.note)}</p>` : '';
    const control = x.n === 1
      ? `<input type="text" id="${id}" name="f1" autocomplete="off" placeholder="e.g. 2026-014, 6 Dec 2026, open…">`
      : `<textarea id="${id}" name="f${x.n}" rows="${x.n === 2 || x.n === 8 ? 3 : 2}" autocomplete="off"${x.note ? ` aria-describedby="${id}-hint"` : ''}></textarea>`;
    return `<div class="log-field"><label for="${id}">${lbl}</label>${help}${control}</div>`;
  };
  return `<form id="log-form" class="tool" action="#decision-record" novalidate>
<button type="submit" disabled hidden></button>
<p class="print-only print-head">Decision log record · ${t(C.meta.title)} · template</p>
<p class="hint print-hide">${t(p.formIntro)}</p>
<p class="action-status arrival" id="log-arrival" role="status"></p>
<noscript><p class="note">Saving, copying, downloading and clearing the record need JavaScript. You can still type in the fields and print the page.</p></noscript>
<p class="note tool-failed" hidden>${t(C.tools.failed)}</p>
<div class="log-grid">${f.map(field).join('')}</div>
<p class="save-state" id="log-save">${t(p.formEmpty)}</p>
<div class="actions" data-js hidden>
<button type="button" class="btn" id="log-copy">${t(p.formCopy)}</button>
<button type="button" class="btn btn-secondary" id="log-download">${t(p.formDownload)}</button>
<button type="button" class="btn btn-secondary" data-print="log">${t(p.formPrint)}</button>
<button type="button" class="btn btn-secondary" id="log-clear">${t(p.formClear)}</button>
<button type="button" class="btn btn-secondary" id="log-undo" hidden>${t(p.formUndo)}</button>
</div>
<p class="action-status" id="log-status" role="status"></p>
<div class="copy-fallback" id="log-fallback" hidden></div>
</form>`;
}
function rPlaybook(L, mode, opt = {}) {
  const p = C.playbook;
  const tierRows = ['quick', 'standard', 'full'].map((k) => [{ html: `<strong>${t(C.tiers[k].name)}</strong>` }, t(C.tiers[k].trigger), t(C.tiers[k].adds)]);
  const steps = `<ol class="steps">${p.steps.map((s) => {
    const panel = p.panels[s.name];
    const ex = panel ? (mode === 'page'
      ? `<details class="worked"><summary>${t(p.panelLabel)}</summary><p>${t(p.panelIntro)}</p><p>${t(panel)}</p></details>`
      : `<p class="worked-static"><strong>${t(p.panelLabel)}:</strong> ${t(panel)}</p>`) : '';
    return `<li><strong>${t(s.name)}.</strong> ${t(s.text)}${ex}</li>`;
  }).join('')}</ol>`;
  const ex = C.examples.items.find((e) => e.tier === 'standard');
  const exRows = p.logFields.map((f) => [{ html: `${f.n}` }, t(cap1(f.label)), ex.record[String(f.n)] ? t(cap1(ex.record[String(f.n)])) : `<span class="muted">${t(p.exampleMissing)}</span>`]);
  const signRows = ['quick', 'standard', 'full'].map((k) => [{ html: `<strong>${t(C.tiers[k].name)}</strong>` }, t(C.tiers[k].signs), t(C.tiers[k].review)]);
  const vendorBlock = mode === 'page' ? rVendorForm(L) : rVendorStatic(L) + P(C.report.toolNotes.vendor, 'note');
  return P(p.standfirst, 'lede') + P(p.start) + P(p.rules) + P(p.maoriLine) +
    `<section class="block" id="tiers-block" aria-labelledby="tiers">` + h(L, p.tiersHeading, 'tiers') +
    table({ caption: 'The three tiers', cols: p.tiersCols, rows: tierRows, captionHidden: true, rowIds: ['tier-quick', 'tier-standard', 'tier-full'] }) + (p.tiersNote ? P(p.tiersNote) : '') + `</section>` +
    `<section class="block" aria-labelledby="five-steps">` + h(L, p.stepsHeading, 'five-steps') + steps + figTrack() + figGate() + `</section>` +
    `<section class="block" id="vendor-block" data-print-part="vendor" aria-labelledby="vendor-questions">` + h(L, p.vendorHeading, 'vendor-questions') + P(p.vendorIntro) +
    `<p>${t(p.vendorFormIntro)} <a href="${C.links.msForm}">${t(p.vendorFormLink)}</a>.</p>` +
    (mode === 'page' ? P(p.vendorPrivacy, 'hint print-hide') + P(p.vendorNoHint, 'hint print-hide') : P(p.vendorNoHintStatic, 'hint')) + vendorBlock + P(p.vendorFootnote, 'note') +
    `<p>${t(p.toolNote)} <a href="${C.links.prototype}">${t(p.toolLink)}</a>.</p></section>` +
    `<section class="block" id="record-block" data-print-part="log" aria-labelledby="decision-record">` + h(L, p.logHeading, 'decision-record') + P(p.logIntro) + figRecord() +
    h(L + 1, 'Rules for the record', 'record-rules') + UL(p.logRules) +
    h(L + 1, p.exampleHeading, 'worked-record') +
    table({ caption: 'The worked example (Standard) as a decision log record', cols: ['Field', 'What it holds', 'Worked example'], rows: exRows }) +
    (mode === 'page' ? h(L + 1, p.formHeading, 'fill-in-a-record') + rLogForm(L) : P(C.report.toolNotes.log, 'note')) + `</section>` +
    `<section class="block" aria-labelledby="sign-off">` + h(L, p.signoffHeading, 'sign-off') +
    table({ caption: p.signoffHeading, cols: p.signoffCols, rows: signRows, captionHidden: true }) + (p.signoffNote ? P(p.signoffNote, 'note') : '') +
    h(L + 1, p.dualHeading, 'dual-authorisation') + p.dual.map((x) => P(x)).join('') + `</section>` +
    `<section class="block" aria-labelledby="red-lines">` + h(L, p.redHeading, 'red-lines') +
    `<ul class="redlines">${p.redLines.map((r) => `<li><svg class="icon stop-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 1h6l4 4v6l-4 4H5l-4-4V5z" fill="currentColor"/></svg> ${t(r)}</li>`).join('')}</ul>` + (p.redNote ? P(p.redNote) : '') +
    h(L + 1, p.candHeading, 'candidates') + `<p>${chip(C.chips.openQuestion, 'chip-open')} ${t(p.candNote)}</p>` + UL(p.candidates) +
    P(p.maoriRedPointer) + `</section>` +
    (opt.choices === false ? '' : `<section class="block" aria-labelledby="playbook-design-choices">` + choicesBlock(L, p.choices, 'playbook-design-choices') + `</section>` +
      `<section class="block" aria-labelledby="playbook-research">` + h(L, p.research.heading, 'playbook-research') + P(p.research.intro) +
      table({ caption: p.research.caption, cols: p.research.cols, rows: p.research.rows.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, t(r[1])]), cls: 'stack research', captionHidden: true }) + `</section>`) +
    sources(C.sources.perSection.playbook);
}
function rExamples(L, mode) {
  const e = C.examples;
  const items = e.items.map((x) => {
    const tier = C.tiers[x.tier].name;
    const rec = Object.entries(x.record || {}).map(([n, v]) => {
      const f = C.playbook.logFields.find((ff) => String(ff.n) === n);
      return `<div><dt>Field ${n}: ${t(f.label)}</dt><dd>${t(cap1(v))}</dd></div>`;
    }).join('');
    const record = !x.record ? '' : mode === 'page'
      ? `<details class="record"><summary>${t(e.recordSummary)}</summary><p class="note">${t(e.recordNote)}</p><dl class="record-list">${rec}</dl></details>`
      : x.tier === 'standard' ? P(e.recordPointer, 'note')
      : `<p class="part-head">${t('As a decision-log record')}</p><dl class="record-list">${rec}</dl>`;
    const preset = C.presets.find((pp) => pp.example === x.id);
    return `<section class="example" id="${uid(x.id)}" aria-labelledby="${x.id}-h">
<h${L} id="${uid(x.id + '-h')}">${t(tier + ': ' + x.title)}</h${L}>
<p class="kicker">${t(x.kicker)}${x.illustrative ? ' ' + chip(C.chips.illustrative) : ''}</p>
<dl class="facts"><div><dt>${t(e.decisionLabel)}</dt><dd>${t(x.decision)}</dd></div><div><dt>${t(e.outcome)}</dt><dd>${t(cap1(x.outcome))}</dd></div></dl>
${P(x.body)}
${x.conditions.length ? `<p class="part-head">${t(x.conditionsHeading)}</p>${UL(x.conditions.map(cap1))}${P(x.conditionsNote)}` : ''}
${x.also.length ? `<p class="part-head">${t(x.alsoHeading)}</p>${UL(x.also.map(cap1))}` : ''}
<dl class="facts"><div><dt>${t(e.review)}</dt><dd>${t(x.review)}</dd></div>${x.sdgTarget ? `<div><dt>${t(e.sdgTarget)}</dt><dd>${t(x.sdgTarget)} <a href="sdgs.html#targets">${t('see the SDG targets')}</a></dd></div>` : ''}</dl>
${x.footnote ? P(x.footnote, 'note') : ''}
${record}
${mode === 'page' && preset ? `<p><a href="index.html?preset=${preset.id}#take-a-bearing">${t(e.takeThis)}<span class="visually-hidden">: ${esc(preset.label)}</span></a></p>` : ''}
</section>`;
  }).join('');
  const th = e.thread;
  const thread = h(L, th.heading, 'one-decision') + P(th.intro) + figThread() + P(th.handoffIntro) +
    `<ul class="handoff">${th.handoff.map(([from, what]) => `<li><strong>${t(from)}:</strong> ${t(what)}</li>`).join('')}</ul>`;
  return P(e.standfirst, 'lede') + thread + items + h(L, e.matrixHeading, 'compare') + (e.matrixIntro ? P(e.matrixIntro) : '') + figCompare() + sources(C.sources.perSection.examples);
}
function rCase(L) {
  const cs = C.caseStudy;
  return P(cs.intro) + figCaught() +
    h(L, cs.why.heading, 'case-why') + cs.why.text.map((p) => P(p)).join('') +
    h(L, cs.steps.heading, 'case-steps') + `<p>${chip(cs.steps.note.replace(/\.$/, ''))}</p>` +
    `<ol class="worked-path">${cs.steps.items.map(([name, text]) => `<li><strong>${t(name)}.</strong> ${t(text)}</li>`).join('')}</ol>` +
    h(L, cs.lessons.heading, 'case-lessons') + OL(cs.lessons.items) +
    P(cs.limit, 'note') + P(cs.closing) + sources(C.sources.perSection.caseStudy);
}
function rSdgs(L) {
  const s = C.sdg;
  return P(s.standfirst, 'lede') +
    `<dl class="goals">${s.goals.map((g) => `<div><dt>${t('SDG ' + g.n)}</dt><dd>${t(g.name)}</dd></div>`).join('')}</dl>` +
    P(s.bridge) + P(s.logic) + P(s.opening, 'note') +
    h(L, 'From target to measure', 'targets') + P(s.baseline) + figLedger() +
    h(L, s.fallingBehindHeading, 'falling-behind') + (s.fallingBehindIntro ? P(s.fallingBehindIntro) : '') + figEwaste() + figFootprint() +
    `<p>${chip(s.analysisLabel)} ${t(s.analysisNote)}</p>` +
    h(L, s.contextHeading, 'context') + P(s.progress) + (s.ictShare ? P(s.ictShare) : '') + P(s.iso) + P(s.futureFit) +
    sources(C.sources.perSection.sdgs);
}
function rNext(L) {
  const n = C.next;
  const first = (cell) => ({ html: `<strong>${t(cell)}</strong>` });
  const recRows = n.recs.map((r, i) => [{ html: `<strong>${i + 1}. ${t(r.title)}</strong>${r.detail ? ' ' + t(r.detail) : ''}${r.measure ? `<span class="rec-measure"><strong>${t(n.recsMeasureLabel)}:</strong> ${t(r.measure)}</span>` : ''}` }, t(r.why), t(r.who), t(r.when), t(r.evidence)]);
  return P(n.standfirst, 'lede') +
    h(L, n.recsHeading, 'what-we-recommend') + P(n.recsIntro) +
    table({ caption: n.recsHeading, cols: n.recsCols, rows: recRows, cls: 'recs choices', captionHidden: true, rowIds: n.recs.map((r, i) => 'rec-' + (i + 1)) }) +
    P(n.recsClosing) +
    h(L, n.pilotHeading, 'the-pilot') + P(n.pilotIntro) +
    table({ caption: n.pilotHeading, cols: n.pilotCols, rows: n.pilot.map((r) => [first(r[0]), ...r.slice(1).map(t)]), captionHidden: true }) +
    P(n.pilotTestsLead) + UL(n.pilotTests) + P(n.pilotNote) + P(n.pilotTime) +
    h(L, n.rolesHeading, 'who-does-what') + P(n.rolesIntro) +
    table({ caption: n.rolesHeading, cols: n.rolesCols, rows: n.roles.map((r) => [first(r[0]), ...r.slice(1).map(t)]), captionHidden: true }) +
    h(L, n.forProximaHeading, 'for-proxima') + `<p>${chip(C.chips.openQuestion, 'chip-open')} ${t('Each of these is for Proxima to decide; this site does not resolve them.')}</p>` + UL(n.forProxima) +
    h(L, n.livingHeading, 'living-tool') + UL(n.living) +
    h(L, n.timelineHeading, 'timeline') + figHorizon() +
    h(L, n.conclusionHeading, 'conclusion') + n.conclusion.map((p) => P(p)).join('') +
    sources(C.sources.perSection.next);
}
// The team: photo (or an initials tile), name and university. The name beside each photo is its caption, so the image alt is empty.
function teamGrid() {
  return `<ul class="team-grid">${C.team.map((m) => `<li>${m.photo
    ? `<img class="team-photo" src="assets/team/${m.photo}" alt="" width="320" height="320" loading="lazy">`
    : `<span class="team-photo team-initials" aria-hidden="true">${esc(m.initials)}</span>`}<p class="team-name">${esc(m.name)}</p><p class="team-uni">${esc(m.university)}</p></li>`).join('')}</ul>`;
}
function rAbout(L) {
  const a = C.about;
  return P(a.standfirst, 'lede') +
    h(L, a.workedHeading, 'how-we-worked') + a.worked.map((p) => P(p)).join('') +
    h(L, a.limitsHeading, 'limits-of-this-work') + UL(a.limits) + sources(C.sources.perSection.about) +
    h(L, a.teamHeading, 'the-team') + P(a.teamIntro) + teamGrid() +
    h(L, a.ackHeading, 'acknowledgements') + P(a.ackIntro) + `<ul class="ack">${a.ack.map((x) => `<li><strong>${t(x.who)}</strong>, ${t(x.why)}</li>`).join('')}</ul>` +
    h(L, a.aiHeading, 'how-we-used-generative-ai') + P(a.ai);
}
function rSources(L) {
  const s = C.sources;
  return P('Every source the site draws on, grouped. A linked title opens the source online. Web sources were last checked on 12 and 13 December 2026. Each page also lists its own sources at the end of each section.', 'lede') +
    s.groups.map((g) => h(L, g.heading) + UL(g.items)).join('') +
    h(L, s.colophonHeading, 'colophon') + s.colophon.map((p) => P(p)).join('') + P(s.aboutPointer);
}

/* ---------- home page tool ---------- */
function rBearingTool() {
  const q = C.triage;
  const fs = q.questions.map((x) => {
    const helpId = `help-${x.key}`, errId = `err-${x.key}`, promptId = `prompt-${x.key}`;
    return `<fieldset class="q" id="q-${x.key}" aria-describedby="${x.help ? helpId + ' ' : ''}${promptId} ${errId}">
<legend><span class="q-n">${x.n}.</span> <span class="q-legend">${t(x.legend)}</span> <span class="q-text">${t(x.text)}</span></legend>
${x.help ? `<p class="hint" id="${helpId}">${t(x.help)}</p>` : ''}
<p class="prompt" id="${promptId}" hidden></p>
<p class="error" id="${errId}" hidden></p>
<div class="options">${x.options.map(([v, l]) => `<label class="opt"><input type="radio" name="${x.key}" value="${v}"> ${t(l)}</label>`).join('')}</div>
</fieldset>`;
  }).join('');
  return `<p>${t(q.intro)}</p>
<noscript><p class="note">${t(q.noscript)}</p></noscript>
<p class="note tool-failed" hidden>${t(C.tools.failed)}</p>
<div class="presets" data-js hidden><p class="presets-intro" id="presets-intro">${t(q.presetsIntro)}</p>
<ul class="preset-list" aria-labelledby="presets-intro">${C.presets.map((p) => `<li><button type="button" class="btn btn-secondary" data-preset="${p.id}">${t(p.label)}</button></li>`).join('')}</ul></div>
<div class="bearing-tool">
<form id="bearing-form" class="tool" action="#tier-rules" novalidate>
${fs}
<fieldset class="q client" id="q-client">
<legend><span class="q-legend">${t(q.clientHigher)}</span></legend>
<div class="options">${q.clientOptions.map(([v, l]) => `<label class="opt"><input type="radio" name="client" value="${v}"${v === 'none' ? ' checked' : ''}> ${t(l)}</label>`).join('')}</div>
</fieldset>
<p class="hint">${t(q.unsureNote)}</p>
<div class="actions"><button type="submit" class="btn" data-js hidden disabled>${t(q.take)}</button> <button type="button" class="btn btn-secondary" id="bearing-clear" data-js hidden>${t(q.clear)}</button></div>
<p class="bearing-near" id="bearing-near" aria-hidden="true"></p>
</form>
<div class="bearing-out">
<p class="print-only print-head">${t(C.meta.title)} · bearing</p>
<div id="bearing-result" class="bearing-card" hidden></div>
<p class="bearing-empty" id="bearing-empty" data-js hidden>${t('Your bearing appears here once you have answered the questions and pressed “Take the bearing”.')}</p>
<p class="action-status" id="bearing-status" role="status"></p>
<div class="copy-fallback" id="bearing-fallback" hidden></div>
</div>
</div>
<section class="block" aria-labelledby="tier-rules">${h(3, q.rulesHeading, 'tier-rules')}${OL(q.rules, 'rules')}</section>
${sources(C.sources.perSection.bearing)}`;
}

/* ---------- page shell ---------- */
// Content hash on asset URLs, so a browser never runs a stale copy after an update.
const ver = (f) => { const p = path.join(SITE, f); return fs.existsSync(p) ? crypto.createHash('sha256').update(fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 8) : '0'; }; // CRLF read as LF
const CSP = "default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
function navList(current) {
  // one span per label: the links are inline-flex, which would drop the space after a lang="mi" word ("Māori data")
  return `<ul>${C.nav.map((n) => `<li><a href="${n.page}"${n.page === current ? ' aria-current="page"' : ''}><span>${t(n.title)}</span></a></li>`).join('')}</ul>`;
}
const railItems = (mainHtml) => [...mainHtml.matchAll(/<h2 id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => `<li><a href="#${m[1]}">${m[2].replace(/<a [^>]*>|<\/a>/g, '')}</a></li>`);
// Below 1000px the rail is not shown, so the same list of sections sits under the page's opening paragraph. The report has its own Contents.
function pageToc(mainHtml, file) {
  const items = railItems(mainHtml);
  if (items.length < 2 || file === 'report.html') return '';
  return `<details class="page-toc"><summary>${t(C.rail.title)}</summary><nav aria-label="${attr(C.rail.navLabel)}"><ol>${items.join('')}</ol></nav></details>`;
}
function rail(mainHtml, file) {
  const items = railItems(mainHtml);
  if (items.length < 2) return '';
  return `<aside class="rail" aria-label="${attr(C.rail.title)}">
<nav aria-labelledby="rail-title"><p class="rail-title" id="rail-title">${t(C.rail.title)}</p><ol>${items.join('')}</ol></nav>
<div class="rail-note"><p>${t(C.meta.draftLine)}</p>${file === 'report.html' ? '' : `<p><a href="report.html">${t(C.rail.report)}</a></p>`}<p data-js hidden><button type="button" class="link-button" data-print="page">Print this page</button></p></div>
</aside>`;
}
function strip(file) {
  const s = C.strips[file];
  if (!s) return '';
  return `<dl class="trio strip">${s.map((x, i) => `<div><dt>${t(C.strips.labels[i])}</dt><dd>${t(x)}</dd></div>`).join('')}</dl>`;
}
const afterLede = (html, extra) => html.replace(/(<p class="lede">[\s\S]*?<\/p>)/, `$1${extra}`);
function pageHead({ file, h1, lede }) {
  return `<div class="page-head"><p class="page-kicker">${t(C.kickers[file])}</p><h1 id="top-heading">${t(h1)}</h1>${lede}</div>`;
}
function page({ file, title, h1, lede = '', body, withRail = true, cls = '', hero = '' }) {
  const head = hero || pageHead({ file, h1, lede });
  const r = withRail ? rail(head + body, file) : '';
  const toc = r ? pageToc(head + body, file) : '';
  const LEDE = /^(\s*<p class="lede">[\s\S]*?<\/p>)/;
  const main = head + (toc && LEDE.test(body) ? body.replace(LEDE, (m) => m + toc) : toc + body);
  const html = `<!doctype html>
<html lang="en-NZ">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#FFFFFF">
<meta name="description" content="${attr(C.meta.description)}">
<title>${esc(title)}</title>
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/site.css?v=${ver('assets/site.css')}">
<script src="assets/data.js?v=${ver('src/content.json')}" defer></script>
<script src="assets/triage.js?v=${ver('assets/triage.js')}" defer></script>
<script src="assets/tools.js?v=${ver('assets/tools.js')}" defer></script>
</head>
<body class="${cls}">
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
<div class="wrap header-inner">
<a class="brand" href="index.html"><span class="brand-name">${t(C.meta.title)}</span> <span class="brand-sub"><span class="brand-for">${t(C.meta.forLabel)}</span><span class="brand-sep"> · </span><span class="brand-status">${t(C.meta.draftLine)}</span></span></a>
<nav class="nav-wide" aria-label="Site">${navList(file)}</nav>
<details class="nav-menu"><summary>Menu</summary><nav aria-label="Site menu">${navList(file)}</nav></details>
</div>
</header>
<div class="wrap page${r ? ' has-rail' : ''}">
<main id="main" tabindex="-1">
${main}
</main>
${r}
</div>
<footer class="site-footer">
<div class="wrap">
<p class="footer-title">${t(C.meta.title)} · ${t(C.meta.forLabel)} · ${t(C.meta.draftLine)}</p>
<p>${t(C.meta.status)}</p>
<ul class="footer-links">
${C.footer.links.map(([href, label]) => `<li><a href="${href}">${t(label)}</a></li>`).join('\n')}
<li><button type="button" class="link-button" data-print="page" data-js hidden>Print this page</button></li>
</ul>
</div>
</footer>
</body>
</html>
`;
  return html;
}

/* ---------- build ---------- */
const CARD = cardSVG();

const PAGES = [];
function build(file, def) {
  IDS = new Set(['main', 'top-heading']);
  const html = page({ file, ...def() });
  PAGES.push(file);
  fs.writeFileSync(path.join(SITE, file), html, 'utf8');
}

build('index.html', () => {
  const H = C.home;
  const core = H.deliverables.filter((d) => d.num);
  const front = H.deliverables.find((d) => !d.num);
  const hero = `<div class="hero">
<div class="hero-text">
<p class="page-kicker">${t(C.kickers['index.html'])}</p>
<h1 id="top-heading">${t(H.headline)}</h1>
${P(H.standfirst, 'lede')}
${P(H.audience)}
<p class="hero-actions"><a class="btn" href="#take-a-bearing">${t(H.heroActions.primary)}</a> <a class="btn btn-secondary" href="report.html">${t(H.heroActions.secondary)}</a></p>
<p class="front-door">${t(H.tiritiLine)} <a href="tiriti.html">${t('Read the Māori data page')}</a>. ${tiritiChip()}</p>
<p class="hero-status">${t(C.meta.draftLine)}. ${t(C.meta.byline)}. <a href="about.html">${t(H.aboutLink)}</a>.</p>
</div>
<div class="hero-art">${wheelSVG()}${wheelKey()}<p class="hero-art-note">${t(H.wheelNote)} <a href="model.html">${t(H.wheelLink)}</a></p></div>
</div>`;
  const deliverables = `<section class="block" aria-labelledby="deliverables">${h(2, H.deliverablesHeading, 'deliverables')}
<p class="front-door"><strong>${t(H.tiritiFirst)}:</strong> <a href="${front.page}">${t(front.title)}</a>. ${t(front.text)} ${t(H.deliverablesIntro)}</p>
<ol class="deliverables">${core.map((d) => `<li><p class="d-kicker">${t(d.kicker)}</p>${h(3, { html: `<a href="${d.page}">${t(d.title)}</a>` }, slug(d.title))}<p class="d-stat"><span class="d-num">${esc(d.num)}</span> ${t(d.unit)}</p><p>${t(d.text)}</p><p class="d-more"><a href="${d.page}">${t(d.more)}</a></p>${homeDownloads(d.page)}</li>`).join('')}</ol>
${h(3, H.alsoHeading, 'also-on-this-site')}<ul class="link-list">${H.also.map((d) => `<li><a href="${d.page}">${t(d.title)}</a><span>${t(d.text)}</span></li>`).join('')}</ul></section>`;
  return {
    title: `${C.meta.title} · ${C.meta.forLabel}`,
    withRail: false,
    cls: 'home',
    hero,
    body:
      `<section class="block tool-section" id="bearing-section" data-print-part="bearing" aria-labelledby="take-a-bearing">${h(2, C.triage.heading, 'take-a-bearing')}${rBearingTool()}</section>` +
      deliverables +
      `<section class="block" aria-labelledby="executive-summary">${h(2, H.summaryHeading, 'executive-summary')}${rSummary({ split: true })}</section>` +
      `<section class="block" aria-labelledby="why-a-compass">${h(2, H.whyHeading, 'why-a-compass')}${rWhy(3, { split: true })}</section>`
  };
});

build('tiriti.html', () => ({
  title: `Māori data · ${C.meta.title}`,
  h1: 'Māori data is the front door and the foundation',
  lede: P(C.tiriti.approach, 'lede'),
  body: rTiriti(2)
}));
build('compass.html', () => ({ title: `The Compass Framework · ${C.meta.title}`, h1: 'The Compass Framework', body: afterLede(rCompass(2), strip('compass.html') + downloads('framework')) }));
build('model.html', () => ({ title: `The Visual Compass Model · ${C.meta.title}`, h1: 'The Visual Compass Model', body: afterLede(rModel(2, 'page'), strip('model.html') + downloads('model')) }));
build('playbook.html', () => ({ title: `The Implementation Playbook · ${C.meta.title}`, h1: 'The Implementation Playbook', body: afterLede(rPlaybook(2, 'page'), strip('playbook.html') + downloads('playbook')) }));
build('examples.html', () => ({
  title: `Three bearings and a case study · ${C.meta.title}`,
  h1: 'Three bearings and a case study',
  body: `<section class="block" aria-labelledby="three-bearings">${h(2, 'Three bearings: one example per tier', 'three-bearings')}${rExamples(3, 'page')}</section>` +
    `<section class="block" aria-labelledby="case-study">${h(2, C.caseStudy.heading, 'case-study')}${rCase(3)}</section>`
}));
build('sdgs.html', () => ({ title: `SDGs 12 and 9 · ${C.meta.title}`, h1: 'Sustainable Development Goals 12 and 9', body: rSdgs(2) }));
build('next.html', () => ({ title: `Recommendations and next steps · ${C.meta.title}`, h1: 'Recommendations and next steps', body: rNext(2) }));
build('about.html', () => ({ title: `About this report · ${C.meta.title}`, h1: 'About this report', body: rAbout(2) }));
build('sources.html', () => ({ title: `Sources and colophon · ${C.meta.title}`, h1: 'Sources and colophon', body: rSources(2) }));

/* ---------- downloads (exports of each deliverable) ---------- */
function fmtSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function fileDetail(f) {
  const p = path.join(SITE, 'assets', f.file);
  if (!fs.existsSync(p)) return f.kind.toUpperCase();
  const buf = fs.readFileSync(p);
  const bits = [f.kind === 'docx' ? 'Word' : f.kind.toUpperCase()];
  if (f.kind === 'pdf') {
    const pages = (buf.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
    bits.push(/poster/.test(f.file) ? 'A3' : 'A4', pages === 1 ? '1 page' : pages + ' pages');
  }
  if (f.kind === 'png' && buf.length > 24) bits.push(`${buf.readUInt32BE(16)} × ${buf.readUInt32BE(20)} pixels`);
  bits.push(fmtSize(buf.length));
  return bits.join(', ');
}
function downloads(key) {
  const e = X[key];
  const items = e.files.map((f) => `<li><a href="assets/${f.file}"${f.kind === 'pdf' || f.kind === 'png' ? '' : ` download="${f.file}"`}>${t(f.label)}</a> <span class="muted">${esc(fileDetail(f))}</span></li>`).join('');
  return `<section class="downloads" aria-labelledby="download">${h(2, e.heading, 'download')}<p>${t(e.intro)}</p><ul class="download-list">${items}</ul></section>`;
}
function homeDownloads(page) {
  const e = X[EXPORT_KEY[page]];
  if (!e) return '';
  const short = { pdf: 'PDF', docx: 'Word', png: 'Image', svg: 'SVG', csv: 'CSV' };
  return `<p class="d-downloads">${t(X.homeLabel)} ${e.files.filter((f) => f.kind !== 'svg' && f.kind !== 'csv').map((f) => `<a href="assets/${f.file}"${f.kind === 'docx' ? ` download="${f.file}"` : ''}>${short[f.kind]}<span class="visually-hidden">, ${t(e.title)}</span></a>`).join(' · ')}</p>`;
}

/* ---------- print pages: what the PDFs and Word files are made from ---------- */
// Links to other pages become links to the live site (or to the same page, when the target is in it),
// so a PDF or Word file never carries a local address.
const sitify = (html, ids) => html.replace(/(<a\b[^>]*?)href="((?:[a-z0-9-]+\.html)|(?:assets\/[\w.-]+))(?:#([\w-]+))?"/g, (m, pre, target, hash) =>
  hash && ids.has(hash) && target.endsWith('.html') ? `${pre}href="#${hash}"` : `${pre}data-site href="${X.siteUrl}${target}${hash ? '#' + hash : ''}"`);
const DOCX = {};
function buildPrint(file, def) {
  IDS = new Set(['main', 'top-heading']);
  FIGSEQ = new Map();
  const d = def();
  FIGSEQ = null;
  const raw = d.hero + d.body;
  const ids = new Set([...raw.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const main = sitify(raw, ids);
  fs.writeFileSync(path.join(SITE, file), page({ file, title: d.title, hero: main, body: '', withRail: false, cls: d.cls }), 'utf8');
  PAGES.push(file);
  if (d.docx) DOCX[d.docx] = { html: main, title: d.docxTitle };
}
// meta.status opens with who prepared it; the cover gives that sentence as its byline and the rest as the note
const STATUS = C.meta.status.match(/^(.+?\.)\s+(.+)$/s);
function cover(e, art = '') {
  const online = X.siteUrl + e.for;
  return `<div class="cover">
<p class="screen-only print-note">${t(e.printNote)}</p>
<p class="page-kicker">${t(e.kicker)}</p>
<h1 id="top-heading">${t(e.title)}</h1>
<p class="cover-sub">${t(e.subtitle)}</p>
<p class="cover-meta">${t(STATUS[1])}<br>${t(X.onlineLabel)} <a href="${online}" data-site>${esc(online)}</a></p>
<p class="note">${t(STATUS[2])}</p>
<p class="docx-only note">${t(X.docxNote)}</p>${art ? `<div class="cover-art">${art}</div>` : ''}
</div>`;
}
const refs = (e, L) => h(L, e.referencesHeading, 'references') + e.referenceGroups.map((g) => {
  const grp = C.sources.groups.find((x) => x.heading === g);
  if (!grp) throw new Error('No source group called ' + g);
  return h(L + 1, grp.heading) + UL(grp.items);
}).join('');
const box = '☐';
const tickList = (items) => `<ul class="ticks">${items.map((i) => `<li>${box} ${t(i)}</li>`).join('')}</ul>`;

buildPrint(X.framework.page, () => {
  const e = X.framework;
  const tir = C.tiriti;
  return {
    title: `${e.title} (print version) · ${C.meta.title}`,
    cls: 'print-doc',
    docx: e.files.find((f) => f.kind === 'docx').file,
    docxTitle: e.title,
    hero: cover(e, wheelSVG()),
    body: P(e.about, 'lede') + rCompass(2, { extras: false }) +
      `<section class="block" aria-labelledby="dimension-statements">` + h(2, tir.dimsHeading, 'dimension-statements') +
      table({ caption: tir.dimsHeading, cols: tir.dimsCols, rows: tir.dims.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, t(r[1]), t(r[2])]), captionHidden: true }) +
      P(tir.articlesNote, 'note') + sources(C.sources.perSection.tiriti) + `</section>` +
      refs(e, 2)
  };
});

buildPrint(X.playbook.page, () => {
  const e = X.playbook;
  const p = C.playbook;
  const q = C.triage;
  const opt = (v) => `<span class="tick">${box} ${v}</span>`;
  const ans = (opts) => opts.map((o) => opt(t(o[1]))).join(' ');
  const triageRows = q.questions.map((x) => [{ html: `<strong>${x.n}. ${t(x.legend)}</strong><br>${t(x.text)}` }, ans(x.options)])
    .concat([[{ html: `<strong>${q.questions.length + 1}. ${t(q.clientHigher)}</strong>` }, ans(q.clientOptions)]]);
  const recordRows = p.logFields.map((f) => [{ html: `<strong>${f.n}.</strong> ${t(cap1(f.label))}${f.note ? `<br><span class="muted">${t(f.note)}</span>` : ''}` }, '']);
  const vendor = C.vendor.map((a) => '<div class="keep">' + h(4, a.area) + (a.note ? P(a.note, 'note') : '') +
    table({ caption: `${e.vendorHeading}: ${a.area}`, cols: e.vendorCols, rows: a.questions.map((x) => [{ html: t(x) }, p.vendorAnswers.map((v) => opt(esc(v))).join(' '), '']), captionHidden: true, cls: 'template vendor-t' }).replace('<table ', '<table data-docx-widths="44,30,26" ') + '</div>').join('');
  const fills = table({ caption: C.model.fillsHeading, cols: C.model.fillsCols, rows: C.model.fills.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, ...r.slice(1).map(t)]) });
  const chk = C.tiriti.checklist;
  return {
    title: `${e.title} (print version) · ${C.meta.title}`,
    cls: 'print-doc',
    docx: e.files.find((f) => f.kind === 'docx').file,
    docxTitle: e.title,
    hero: cover(e),
    body: h(2, e.partsHeading, 'in-this-guide') + UL(e.parts) +
      h(2, e.part1, 'part-1', ' class="part docx-break"') + rPlaybook(3, 'report', { choices: false }) +
      h(2, e.part2, 'part-2', ' class="part docx-break"') +
      h(3, e.triageHeading, 'triage-worksheet') + P(e.triageIntro) +
      table({ caption: e.triageHeading, cols: e.triageCols, rows: triageRows, captionHidden: true, cls: 'template' }).replace('<table ', '<table data-docx-widths="62,38" ') +
      h(4, e.rulesHeading, 'triage-rules') + OL(q.rules) +
      h(4, e.resultHeading, 'triage-result') +
      table({ caption: e.resultHeading, cols: e.resultCols, rows: e.resultRows.map((r) => [{ html: `<strong>${t(r)}</strong>` }, '']), captionHidden: true, cls: 'template' }).replace('<table ', '<table data-docx-widths="45,55" ') +
      h(3, e.ringsHeading, 'tier-rings') + P(e.ringsIntro) + fills +
      `<dl class="rings">${C.model.rings.map((r) => `<div><dt>${t(r.name)}</dt><dd>${t(r.text)}</dd></div>`).join('')}</dl>` +
      h(2, e.part3, 'part-3', ' class="part docx-break"') +
      h(3, e.recordHeading, 'record-template') + P(e.recordIntro) + UL(p.logRules) +
      table({ caption: e.recordHeading, cols: e.recordCols, rows: recordRows, captionHidden: true, cls: 'template' }).replace('<table ', '<table data-docx-widths="38,62" ') +
      h(3, e.vendorHeading, 'vendor-template') + P(e.vendorIntro) +
      `<p>${t(p.vendorFormIntro)} <a href="${C.links.msForm}">${t(p.vendorFormLink)}</a>.</p>` + P(p.vendorNoHintStatic, 'hint') + vendor + P(p.vendorFootnote, 'note') +
      h(2, e.part4, 'part-4', ' class="part docx-break"') +
      h(3, e.gateHeading, 'gate-checklist') + P(e.gateIntro) +
      P(e.redCheck, 'part-head') + tickList(p.redLines) +
      P(e.gateChecks, 'part-head') + tickList(p.gates.map(cap1)) +
      P(e.outcomeLabel, 'part-head') + tickList(p.outcomes) +
      h(3, e.maoriHeading, 'maori-red-lines-checklist') + P(e.maoriIntro) + tickList([...C.tiriti.maoriRed.start, ...C.tiriti.maoriRed.proposed]) +
      h(3, chk.heading, 'maori-companion-checklist') + P(chk.intro) +
      table({ caption: chk.heading, cols: [...chk.cols, e.companionDone], rows: chk.rows.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, t(r[1]), t(r[2]), box]), captionHidden: true, cls: 'template' }).replace('<table ', '<table data-docx-widths="20,40,30,10" ') +
      sources(C.sources.perSection.tiriti) +
      refs(e, 2)
  };
});

buildPrint(X.model.page, () => {
  const e = X.model;
  const s = C.model;
  const tir = C.tiriti;
  const tierQs = C.triage.questions.filter((x) => x.key !== 'maori');
  const fills = table({ caption: s.fillsHeading, cols: s.fillsCols, rows: s.fills.map((r) => [{ html: `<strong>${t(r[0])}</strong>` }, ...r.slice(1).map(t)]) });
  const poster = `<div class="poster-sheet">
<p class="screen-only print-note">${t(e.printNote)}</p>
<header class="poster-head">
<p class="page-kicker">${t(e.kicker)} · ${t(C.meta.draftLine)}</p>
<h1 id="top-heading">${t(e.title)}</h1>
<p class="poster-sub">${t(e.subtitle)}</p>
</header>
<div class="poster-main">
<div class="poster-wheel">${wheelSVG()}<p class="poster-wheel-note">${t(C.home.wheelNote)}</p></div>
<div class="poster-side">
<section aria-labelledby="poster-step-1"><h2 id="poster-step-1"><span class="poster-num">1</span> ${t(e.step1)}</h2>
<p class="poster-trigger">${t(tir.trigger)}</p>
<p><strong>${t(tir.flow.heldLabel)}:</strong> ${t(tir.flow.held)}</p>
<p><strong>${t(tir.flow.clearLabel)}:</strong> ${t(tir.flow.clear)}</p></section>
<section aria-labelledby="poster-step-2"><h2 id="poster-step-2"><span class="poster-num">2</span> ${t(e.step2)}</h2>
<ol class="poster-qs">${tierQs.map((x) => `<li><strong>${t(x.legend)}:</strong> ${t(x.text)}</li>`).join('')}</ol>
<p class="note">${t(e.tierRule)}</p></section>
<section aria-labelledby="poster-step-3"><h2 id="poster-step-3"><span class="poster-num">3</span> ${t(e.step3)}</h2>${fills}</section>
</div>
</div>
<div class="poster-row">
<section aria-labelledby="poster-rings"><h2 id="poster-rings">${t(e.ringsHeading)}</h2><dl class="rings">${s.rings.map((r) => `<div><dt>${t(r.name)}</dt><dd>${t(r.text)}</dd></div>`).join('')}</dl></section>
<section aria-labelledby="poster-zero"><h2 id="poster-zero">${t(e.zeroHeading)}</h2><p>${t(C.figures.north.caption)}</p><blockquote class="pull"><p>${t('‘' + C.home.why.quote.text + '’')}</p><footer>${t(C.home.why.quote.attribution)}</footer></blockquote></section>
<section aria-labelledby="poster-walk"><h2 id="poster-walk">${t(e.walkHeading)}</h2><ol class="poster-walk">${s.walk.stops.map((x) => `<li><strong>${t(x.label)}.</strong> ${t(x.text)}</li>`).join('')}</ol></section>
</div>
<footer class="poster-foot">
${sources(C.sources.perSection.model)}
<p>${t(C.meta.status)} ${t(X.onlineLabel)} <a href="${X.siteUrl}${e.for}" data-site>${esc(X.siteUrl + e.for)}</a></p>
</footer>
</div>`;
  return { title: `${e.title} (poster) · ${C.meta.title}`, cls: 'print-doc poster', hero: poster, body: '' };
});

for (const [file, d] of Object.entries(DOCX)) {
  fs.writeFileSync(path.join(SITE, 'assets', file), htmlToDocx(d.html, {
    title: `${d.title} · ${C.meta.title}`, subject: C.meta.description, creator: X.creator, lang: 'en-NZ', dateISO: C.meta.dateISO,
    footer: `${C.meta.title} · ${d.title} · ${C.meta.draftLine}`
  }));
}

/* ---------- report ---------- */
// Section titles and contents lines are in content.json (report.sections); each is matched to its renderer by id.
const RENDER = {
  'executive-summary': () => rSummary(),
  'why-a-compass': () => rWhy(3),
  'te-tiriti': () => P(C.tiriti.approach, 'lede') + rTiriti(3),
  'compass-framework': () => rCompass(3),
  'visual-compass-model': () => rModel(3, 'report'),
  'implementation-playbook': () => rPlaybook(3, 'report'),
  'three-bearings': () => rExamples(3, 'report'),
  'case-study': () => rCase(3),
  'sdgs': () => rSdgs(3),
  'recommendations': () => rNext(3),
  'about-this-report': () => rAbout(3)
};
// These follow the section before them on the same printed page; every other section starts a new page.
const NO_BREAK = new Set(['why-a-compass', 'case-study']);
const REPORT = C.report.sections.map((sec) => {
  if (!RENDER[sec.id]) throw new Error('No renderer for report section ' + sec.id);
  return { ...sec, render: RENDER[sec.id], brk: !NO_BREAK.has(sec.id) };
});
const PAGE_TO_SECTION = { 'tiriti.html': 'te-tiriti', 'compass.html': 'compass-framework', 'model.html': 'visual-compass-model', 'playbook.html': 'implementation-playbook', 'examples.html': 'three-bearings', 'sdgs.html': 'sdgs', 'next.html': 'recommendations', 'about.html': 'about-this-report', 'sources.html': 'sources-and-colophon' };

IDS = new Set(['main', 'top-heading']);
const reportIds = ['contents', ...REPORT.map((s) => s.id), 'sources-and-colophon'];
reportIds.forEach((i) => IDS.add(i));
// Title block: who the report is for and by, its authors by university, the date, and where the interactive version is. No photos here.
const UNIS = [...new Set(C.team.map((m) => m.university))];
const titleBlock = `<div class="page-head title-block">
<p class="page-kicker">${t(C.kickers['report.html'])}</p>
<h1 id="top-heading">${t(C.report.title)}</h1>
<p class="tb-sub">${t(C.report.subtitle)}</p>
<p class="tb-label">${t(C.report.authorsLabel)}</p>
<ul class="tb-authors">${UNIS.map((u) => `<li><span class="tb-uni">${esc(u)}:</span> ${C.team.filter((m) => m.university === u).map((m) => esc(m.name)).join(', ')}</li>`).join('')}</ul>
<p class="tb-date"><time datetime="${C.meta.dateISO}">${t(C.meta.date)}</time></p>
<p class="tb-online">${t(C.report.onlineLabel)} <a href="${X.siteUrl}">${esc(X.siteUrl)}</a></p>
<p class="note">${t(C.report.note)}</p>
</div>`;
let reportBody = `<p data-js hidden><button type="button" class="btn" data-print="page">${t(C.report.printButton)}</button></p>
<section class="report-section contents" aria-labelledby="contents"><h2 id="contents">${t(C.report.contentsHeading)}</h2>
<ol class="toc">${REPORT.map((s, i) => `<li><span class="sec-num">${String(i + 1).padStart(2, '0')}</span><span class="toc-body"><a href="#${s.id}">${t(s.title)}</a> <span class="muted">${t(s.desc)}</span></span></li>`).join('')}<li><span class="sec-num"></span><span class="toc-body"><a href="#sources-and-colophon">${t(C.report.sourcesTitle)}</a></span></li></ol>
${h(3, C.report.routesHeading, 'ways-to-read')}<ul>${C.report.routes.map((r) => `<li><strong>${t(r.label)}:</strong> ${t(r.text)}</li>`).join('')}</ul>${P(C.report.routesGuide)}
</section>`;
FIGREF = true;
REPORT.forEach((s, i) => {
  const num = String(i + 1).padStart(2, '0');
  reportBody += `<section class="report-section${s.brk ? ' page-break' : ''}" aria-labelledby="${s.id}"><h2 id="${s.id}"><span class="sec-num">${num}</span> ${t(s.title)}</h2>${s.render()}<p class="back-toc"><a href="#contents">${t(C.report.backToContents)}</a></p></section>\n`;
});
FIGREF = false;
reportBody += `<section class="report-section page-break" aria-labelledby="sources-and-colophon"><h2 id="sources-and-colophon">${t(C.report.sourcesTitle)}</h2>${rSources(3)}<p class="back-toc"><a href="#contents">${t(C.report.backToContents)}</a></p></section>`;
// Point page links at the matching report anchors where the target is in the report.
reportBody = reportBody.replace(/href="([a-z]+\.html)(#[\w-]+)?"/g, (m, pg, hash) => {
  if (pg === 'report.html') return m;
  if (hash && IDS.has(hash.slice(1))) return `href="${hash}"`;
  if (!hash && PAGE_TO_SECTION[pg]) return `href="#${PAGE_TO_SECTION[pg]}"`;
  return m;
});
{
  const html = page({ file: 'report.html', title: `${C.report.title} (${C.meta.date})`, hero: titleBlock, body: reportBody, cls: 'report' });
  fs.writeFileSync(path.join(SITE, 'report.html'), html, 'utf8');
  PAGES.push('report.html');
}

/* ---------- assets: data.js, CSV, card SVG, favicon ---------- */
const csvCell = (s) => (/[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
const csvRows = [C.csv.blankCols];
for (const a of C.vendor) for (const q of a.questions) csvRows.push([a.area, q, C.csv.options, C.csv.note, '']);
fs.writeFileSync(path.join(SITE, 'assets', C.csv.file), String.fromCharCode(0xfeff) + csvRows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n', 'utf8');

fs.writeFileSync(path.join(SITE, 'assets', C.svgFiles.card), CARD.svg('').replace(/<span lang="mi">([^<]*)<\/span>/g, '<tspan xml:lang="mi">$1</tspan>'), 'utf8');

fs.writeFileSync(path.join(SITE, 'assets', 'favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="#0B4F54"/><path d="M16 4 L20 17 L12 17Z" fill="#EAD046"/><path d="M16 28 L20 17 L12 17Z" fill="#FFFFFF"/></svg>\n`, 'utf8');

const data = {
  date: C.meta.date,
  title: C.meta.title,
  mi: C.mi,
  tiers: C.tiers,
  triage: { questions: C.triage.questions.map((q) => ({ key: q.key, n: q.n, legend: q.legend, options: q.options })), errors: C.triage.errors, presetPrompt: C.triage.presetPrompt, presetDone: C.triage.presetDone, card: C.triage.card, copyTemplate: C.triage.copyTemplate },
  presets: C.presets,
  redLines: C.playbook.redLines,
  maoriRedStart: C.tiriti.maoriRed.start,
  examples: Object.fromEntries(C.examples.items.map((e) => [e.tier, e.id])),
  vendor: C.vendor.map((a) => ({ id: a.id, area: a.area, questions: a.questions })),
  vendorAnswers: C.playbook.vendorAnswers,
  csv: C.csv,
  tools: C.tools,
  log: { fields: C.playbook.logFields.map((f) => ({ n: f.n, label: f.label })), saved: C.playbook.formSaved, blocked: C.playbook.formBlocked, empty: C.playbook.formEmpty, copied: C.playbook.formCopied, cleared: C.playbook.formCleared, restored: C.playbook.formRestored, tooLong: C.playbook.formTooLong, savedNoTime: C.playbook.formSavedNoTime, alreadyEmpty: C.playbook.formAlreadyEmpty, undoHint: C.playbook.formUndoHint, copyTitle: C.playbook.formCopyTitle, file: C.playbook.formFile, downloaded: C.playbook.formDownloaded, fromBearing: C.playbook.formFromBearing, fromBearingKept: C.playbook.formFromBearingKept, f4Options: C.triage.questions[0].options },
  vendorText: { followEmpty: C.playbook.followEmpty, owner: C.playbook.taskOwner, date: C.playbook.taskDate, notSet: C.playbook.vendorNotSet, tally: C.playbook.vendorTally, tallyUnsure: C.playbook.vendorTallyUnsure, tallyNo: C.playbook.vendorTallyNo, downloaded: C.playbook.vendorDownloaded, noteLabel: C.playbook.vendorNoteLabel, copyTitle: C.playbook.vendorCopyTitle, copied: C.playbook.vendorCopied, cleared: C.playbook.vendorCleared, restored: C.playbook.vendorRestored, alreadyEmpty: C.playbook.vendorAlreadyEmpty, notKept: C.playbook.vendorNotKept },
  model: { captions: C.model.captions, stops: C.model.walk.stops, walk: C.model.walk }
};
fs.writeFileSync(path.join(SITE, 'assets', 'data.js'), '/* Generated by build/build.mjs from src/content.json. Do not edit by hand. */\nwindow.COMPASS = ' + JSON.stringify(data).replace(/\s*\{fig:[a-z]+\}/g, '') + ';\n', 'utf8');

console.log('Built', PAGES.length, 'pages:', PAGES.join(', '));
