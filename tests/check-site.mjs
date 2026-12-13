// Static checks on the built pages. Run from anywhere; from the folder that holds index.html: node tests/check-site.mjs
// No dependencies: a small tag scanner is enough for the HTML this site generates.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipStored } from '../build/docx.mjs';
import { EXPORT_JOBS, exportHash } from '../build/export-hash.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const C = JSON.parse(fs.readFileSync(path.join(SITE, 'src', 'content.json'), 'utf8'));
const pages = fs.readdirSync(SITE).filter((f) => f.endsWith('.html'));
const ALLOWED_EXTERNAL = new Set([C.links.msForm, C.links.prototype]);
// The source list links each title to the publisher's own page. Those https addresses are allowed on the two pages that carry the list, and nowhere else.
const SOURCE_LINKS = new Set(C.sources.groups.flatMap((g) => g.items).flatMap((i) => [...i.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)].map((m) => m[1])));
// The print versions of the deliverables carry their own reference lists, so they count as source pages too.
const SOURCE_PAGES = new Set(['sources.html', 'report.html', C.exports.framework.page, C.exports.playbook.page, C.exports.model.page]);
const VOID = new Set(['meta', 'link', 'img', 'input', 'br', 'hr', 'source', 'col', 'path', 'circle', 'rect', 'line', 'polygon', 'stop']);
const FORBIDDEN = [
  [/pending m[aā]ori review/i, '"pending Māori review"'],
  // the verb is allowed: "lead to", and the framework document's "would lead the organisation to change course" (P2D5, verbatim)
  [/\blead(s)?\b(?! to| the organisation to)/i, '"lead" (role title)'],
  [/Wai 1835/, 'Wai 1835'],
  [/South Africa/i, 'South Africa'],
  [/\bSAST\b/, 'SAST'],
  // Sources must name the report or document: outlet and date, or model and year.
  [/News reports on Deloitte/i, 'case study source with no outlet or date'],
  [/Apple and Microsoft product environmental reports/i, 'laptop figure source with no model or year'],
  [/viewport-fit|generator|C2PA/i, 'vendor/provenance meta'],
  [/30 November 2026|26 Nov 2026|27 Nov 2026/, 'stale draft date'],
  // 8 Dec deck feedback: The Proxima Way is only ever The Proxima Way (Proxima's own guidance), and the 14 Nov research brief is not cited.
  [/procurement hotspot/i, '"procurement hotspot guide" (call it The Proxima Way)'],
  [/research brief/i, 'research brief citation'],
  // tests/private-names.txt is a local file that is not published (one name per line). A line that starts with "!" is a name that must never
  // appear anywhere, the team block and the author list included. The other lines are extra words for the member-name check below.
  ...(() => {
    const f = path.join(SITE, 'tests', 'private-names.txt');
    if (!fs.existsSync(f)) return [];
    const names = fs.readFileSync(f, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s.startsWith('!')).map((s) => s.slice(1).trim()).filter(Boolean);
    return names.length ? [[new RegExp('\\b(' + names.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b'), 'private name']] : [];
  })()
];
// The site is the final written piece (15 December 2026): nothing a reader sees may read as unfinished.
// Checked against visible page text, the tools' strings and every string in content.json. To allow a
// legitimate phrase that contains one of these words, add it to STATUS_OK (none are needed at present).
const STATUS_OK = [];
const STATUS_WORDS = [
  [/\bdraft\w*/i, 'the word draft'],
  [/still being written|being written up/i, 'still being written'],
  [/not yet (drafted|written|finished|complete)/i, 'not yet drafted'],
  [/\b(work )?in progress\b/i, 'in progress'],
  [/\bto come\b/i, 'to come'],
  [/(being|to be) confirmed|\bTBC\b|\bTBD\b/i, 'being confirmed'],
  [/placeholder|lorem ipsum/i, 'placeholder text']
];
const statusProblems = (text) => {
  let t = text;
  for (const ok of STATUS_OK) t = t.split(ok).join(' ');
  return STATUS_WORDS.map(([re, label]) => { const m = t.match(re); return m ? label + ': "' + m[0] + '"' : null; }).filter(Boolean);
};
const MI_RE = new RegExp('(?<![\\p{L}])(' + [...C.mi].sort((a, b) => b.length - a.length).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}])', 'iu');

// The Content-Security-Policy every page carries, word for word (as the pages had it on 13 Dec 2026).
const CSP_WANT = "default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
const problems = [];
const note = (file, msg) => problems.push(`${file}: ${msg}`);

// Every page the site is meant to have. A page that is missing, or one that is not listed here, is a problem.
const EXPECTED_PAGES = ['index.html', 'tiriti.html', 'compass.html', 'model.html', 'playbook.html', 'examples.html', 'sdgs.html', 'next.html', 'about.html', 'sources.html', 'report.html', C.exports.framework.page, C.exports.playbook.page, C.exports.model.page];
for (const f of EXPECTED_PAGES) if (!pages.includes(f)) note(f, 'page is missing (run node build/build.mjs)');
for (const f of pages) if (!EXPECTED_PAGES.includes(f)) note(f, 'page is not in the expected list in tests/check-site.mjs');
for (const n of C.nav) if (!EXPECTED_PAGES.includes(n.page)) note('src/content.json', `nav links to ${n.page}, which is not a page of the site`);

// People's names: an allow-list.
// Team members are named in two blocks only: the team block (About this report, and section 11 of the report) and the author list in the report's title block.
// The name pattern is each full name in content.json (team), each part of a name with four or more letters, and any extra names in tests/private-names.txt (one per line, not published; a leading "!" marks a name that is never published and is ignored here).
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const TEAM_NAMES = (C.team || []).map((m) => m.name);
const EXTRA_NAMES = (() => {
  const f = path.join(SITE, 'tests', 'private-names.txt');
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).map((s) => s.replace(/^\s*!/, '').trim()).filter(Boolean) : [];
})();
const MEMBER_WORDS = [...new Set([...TEAM_NAMES, ...TEAM_NAMES.flatMap((n) => n.split(/\s+/)).filter((w) => w.length >= 4), ...EXTRA_NAMES])];
const MEMBER_RE = MEMBER_WORDS.length ? new RegExp('\\b(' + MEMBER_WORDS.map(escRe).join('|') + ')\\b') : null;
const TEAM_BLOCK = /<ul class="team-grid">[\s\S]*?<\/ul>/g;
const AUTHOR_BLOCK = /<ul class="tb-authors">[\s\S]*?<\/ul>/g;
const NAME_BLOCKS = { 'about.html': { team: 1, authors: 0 }, 'report.html': { team: 1, authors: 1 } };
const memberLeak = (s) => (MEMBER_RE ? (s.match(MEMBER_RE) || [null])[0] : null);
// The reviewer, the partner contact and the mentor are named only on the pages listed, which are the pages that named them before the acknowledgements moved, plus About this report.
// On About this report the partner contact and the mentor are named in the acknowledgements list and nowhere else.
const NAMED_ELSEWHERE = [
  [/Potaua|Biasiny-Tule/, 'the reviewer', ['index.html', 'tiriti.html', 'compass.html', 'model.html', 'playbook.html', 'next.html', 'about.html', 'sources.html', 'report.html', C.exports.framework.page, C.exports.playbook.page, C.exports.model.page]],
  [/Saskia|Verraes|Claudia|\bNisa\b/, 'the partner contact or the mentor', ['about.html', 'sources.html', 'report.html']]
];
const ACK_BLOCK = /<ul class="ack">[\s\S]*?<\/ul>/g;
// No email address in any built file. No student ID either: no run of seven or more digits, and no university username (two to four letters, then three digits).
// The live site address is left out of the username check: its host name is the hosting account's name.
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const idLeak = (s) => {
  const text = s.split(C.exports.siteUrl).join(' ').split(C.exports.siteUrl.replace(/^https:\/\//, '')).join(' ').replace(/\?v=[0-9a-f]+/g, '');
  return (text.match(/(?<![\w.])\d{7,}(?![\w.])/) || text.match(/\b[a-z]{2,4}\d{3}\b/) || [null])[0];
};
function personalData(file, s) {
  const e = s.match(EMAIL_RE);
  if (e) note(file, `email address: "${e[0]}"`);
  const id = idLeak(s);
  if (id) note(file, `looks like a student ID or username: "${id}"`);
}
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].slice(1).map((m) => [m[1], m[2] ?? '']));

const idsByPage = {};
const parsed = {};
for (const f of pages) {
  const html = fs.readFileSync(path.join(SITE, f), 'utf8');
  const tokens = [...html.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g)];
  parsed[f] = { html, tokens };
  idsByPage[f] = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
}

for (const f of pages) {
  const { html, tokens } = parsed[f];
  // language
  if (!/<html lang="en-NZ">/.test(html)) note(f, 'html lang is not en-NZ');
  // ids
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const dup = all.filter((x, i) => all.indexOf(x) !== i);
  if (dup.length) note(f, 'duplicate ids: ' + [...new Set(dup)].join(', '));
  // landmarks
  if ((html.match(/<main[\s>]/g) || []).length !== 1) note(f, 'not exactly one <main>');
  if ((html.match(/<h1[\s>]/g) || []).length !== 1) note(f, 'not exactly one <h1>');
  // CSP hygiene
  if (/\sstyle="/.test(html)) note(f, 'inline style attribute (blocked by CSP)');
  if (/<script(?![^>]*\ssrc=)[^>]*>/.test(html)) note(f, 'inline script');
  if (!/http-equiv="Content-Security-Policy"/.test(html)) note(f, 'no CSP meta');
  else if ((html.match(/http-equiv="Content-Security-Policy"/g) || []).length !== 1 || !html.includes('http-equiv="Content-Security-Policy" content="' + CSP_WANT + '"')) note(f, 'CSP is not exactly the expected policy (CSP_WANT in tests/check-site.mjs)');
  if (/img-src[^;"]*data:/.test(html)) note(f, 'CSP allows data: images, which nothing uses');
  // forms: nothing typed may reach the address bar or the host, with scripts on, off or failing
  if (!/form-action 'none'/.test(html)) note(f, "CSP does not set form-action 'none'");
  if (/<(button|input|select|textarea)\b[^>]*\sform(action)?=/.test(html)) note(f, 'control with a form or formaction attribute');
  for (const fm of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/g)) {
    const fid = (fm[1].match(/\sid="([^"]+)"/) || [])[1] || '(no id)';
    const has = (attrs, name) => new RegExp('\\s' + name + '(?=[\\s=]|$)').test(attrs);
    const subs = [...fm[2].matchAll(/<(button|input)\b([^>]*)>/g)].filter((c) => (c[1] === 'button' ? !/\stype="(button|reset)"/.test(c[2]) : /\stype="(submit|image)"/.test(c[2])));
    if (!subs.length) note(f, `form ${fid} has no disabled first submit button, so Enter would submit it`);
    subs.forEach((c, i) => {
      if (!has(c[2], 'disabled') || !has(c[2], 'hidden')) note(f, `form ${fid}: submit control ${i + 1} is not disabled and hidden in the HTML`);
      if (fid !== 'bearing-form' && (i > 0 || has(c[2], 'data-js'))) note(f, `form ${fid}: a control could submit the form`);
    });
  }

  const stack = [];
  let lastH = 0, inTitle = false, h2count = 0;
  const labelFor = new Set([...html.matchAll(/<label[^>]*\sfor="([^"]+)"/g)].map((m) => m[1]));
  let textOutsideMi = '';
  for (const m of tokens) {
    const [whole, close, nameRaw, rest, text] = m;
    if (whole.startsWith('<!--')) continue;
    if (text != null) {
      if (inTitle) continue;
      const inMi = stack.some((s) => s.lang === 'mi');
      const inScriptOrStyle = stack.some((s) => s.name === 'script' || s.name === 'style');
      if (!inMi && !inScriptOrStyle) textOutsideMi += decode(text) + ' ';
      continue;
    }
    const name = nameRaw.toLowerCase();
    if (close) {
      if (name === 'title') inTitle = false;
      for (let i = stack.length - 1; i >= 0; i--) { if (stack[i].name === name) { stack.length = i; break; } }
      continue;
    }
    const a = attrs('<' + name + rest);
    // no inline event handler (onclick= and the like): the scripts attach their own listeners
    const onAttr = rest.replace(/"[^"]*"|'[^']*'/g, '""').match(/\son[a-z]+\s*=/i);
    if (onAttr) note(f, 'inline event handler attribute on <' + name + '>: ' + onAttr[0].trim());
    if (name === 'title' && !stack.some((s) => s.name === 'svg')) inTitle = true;
    if (/^h[1-6]$/.test(name)) {
      const lvl = +name[1];
      if (!stack.some((s) => s.name === 'svg')) {
        if (lastH && lvl > lastH + 1) note(f, `heading jumps from h${lastH} to h${lvl} (${a.id || ''})`);
        if (lvl > 1 && !a.id) note(f, `h${lvl} without id`);
        lastH = lvl;
        if (lvl === 2) h2count++;
      }
    }
    if (name === 'img' && !('alt' in a)) note(f, 'img without alt');
    if (name === 'svg' && !('aria-hidden' in a) && !(a.role === 'img' && a['aria-labelledby'])) note(f, 'svg without aria-hidden or role=img + aria-labelledby');
    if ((name === 'input' && a.type !== 'hidden') || name === 'select' || name === 'textarea') {
      const wrapped = stack.some((s) => s.name === 'label');
      if (!wrapped && !(a.id && labelFor.has(a.id)) && !a['aria-label'] && !a['aria-labelledby']) note(f, `${name} ${a.id || a.name} has no label`);
    }
    if (name === 'table') {
      if (!/<caption/.test(html.slice(m.index, m.index + 400))) note(f, 'table without caption');
    }
    if (name === 'a' && 'href' in a) {
      const href = a.href;
      if (decode(href).startsWith(C.exports.siteUrl)) {
        // a print page links to the live site; check the page and anchor exist here
        const [file, hash] = decode(href).slice(C.exports.siteUrl.length).split('#');
        if (!fs.existsSync(path.join(SITE, file))) note(f, 'broken site link ' + href);
        else if (hash && file.endsWith('.html') && !idsByPage[file]?.has(hash)) note(f, 'broken site anchor ' + href);
      } else if (/^https?:/.test(href)) { if (!ALLOWED_EXTERNAL.has(decode(href)) && !(SOURCE_PAGES.has(f) && SOURCE_LINKS.has(decode(href)))) note(f, 'unexpected external link ' + href); }
      else if (href.startsWith('#')) { if (href.length > 1 && !idsByPage[f].has(href.slice(1))) note(f, 'broken anchor ' + href); }
      else {
        const [file, hash] = href.split('#');
        const target = file.split('?')[0];
        if (!fs.existsSync(path.join(SITE, target))) note(f, 'broken link ' + href);
        else if (hash && target.endsWith('.html') && !idsByPage[target]?.has(hash)) note(f, 'broken anchor ' + href);
      }
    }
    if ((name === 'link' || name === 'script' || name === 'img') && (a.href || a.src)) {
      const u = (a.href || a.src).split('?')[0];
      if (/^https?:|^\/\//.test(u)) note(f, 'third-party resource ' + u);
      else if (!fs.existsSync(path.join(SITE, u))) note(f, 'missing resource ' + u);
    }
    if (!VOID.has(name) && !rest.trim().endsWith('/')) stack.push({ name, lang: a.lang });
  }
  // te reo outside lang="mi"
  const leak = textOutsideMi.match(new RegExp(MI_RE.source, 'giu'));
  if (leak) note(f, 'te reo not marked lang="mi": ' + [...new Set(leak)].join(', '));
  // forbidden strings (whole file, including attributes)
  for (const [re, label] of FORBIDDEN) { const m = html.match(re); if (m) note(f, `forbidden ${label}: "${m[0]}"`); }
  // unfinished-status wording in visible text
  for (const p of statusProblems(textOutsideMi)) note(f, 'reads as unfinished, ' + p);
  // names, email addresses and IDs
  {
    const want = NAME_BLOCKS[f] || { team: 0, authors: 0 };
    const team = (html.match(TEAM_BLOCK) || []).length, authors = (html.match(AUTHOR_BLOCK) || []).length;
    if (team !== want.team) note(f, `${team} team block(s); expected ${want.team}`);
    if (authors !== want.authors) note(f, `${authors} author list(s) in a title block; expected ${want.authors}`);
    const leak = memberLeak(html.replace(TEAM_BLOCK, '').replace(AUTHOR_BLOCK, ''));
    if (leak) note(f, `a team member's name outside the team block and the report title block: "${leak}"`);
    for (const m of [...(html.match(TEAM_BLOCK) || []), ...(html.match(AUTHOR_BLOCK) || [])]) {
      for (const n of TEAM_NAMES) if (!m.includes(n)) note(f, `a team block or author list does not name ${n.split(' ').map((w) => w[0]).join('')} (see team in content.json)`);
      if (/\d{5,}|@/.test(m.replace(/\s(?:width|height)="\d+"/g, ''))) note(f, 'a team block or author list holds a long number or an @ sign');
    }
    for (const [re, who, allowed] of NAMED_ELSEWHERE) if (re.test(html) && !allowed.includes(f)) note(f, `names ${who}, which this page did not do before; the acknowledgements are in About this report`);
    if (f === 'about.html' && NAMED_ELSEWHERE[1][0].test(html.replace(ACK_BLOCK, ''))) note(f, 'names the partner contact or the mentor outside the acknowledgements list');
    personalData(f, html);
  }
  // sources and figures
  if (!/class="sources"/.test(html) && f !== 'sources.html') note(f, 'no sources line');
  for (const fig of html.matchAll(/<figure[\s\S]*?<\/figure>/g)) {
    // a figure whose only source was the team itself has its source left empty in content.json (8 Dec); every other figure needs one
    const key = (fig[0].match(/<figure[^>]* id="fig-([a-z]+)/) || [])[1];
    const teamOnly = !!(key && C.figures[key] && !C.figures[key].source);
    if (!/class="fig-num"/.test(fig[0]) || (!teamOnly && !/class="fig-source"/.test(fig[0]))) note(f, 'figure without number or source');
  }
  if (f === 'report.html') {
    for (const sec of html.matchAll(/<section class="report-section[^"]*" aria-labelledby="([^"]+)">([\s\S]*?)<\/section>\n?(?=<section class="report-section|<\/main>)/g)) {
      if (sec[1] !== 'contents' && sec[1] !== 'sources-and-colophon' && !/class="sources"/.test(sec[2])) note(f, `report section ${sec[1]} has no sources line`);
    }
  }
}
// assets
for (const a of ['assets/tools.js', 'assets/data.js', 'assets/triage.js', 'assets/site.css', 'assets/vendor-questions.csv', 'assets/compass-card.svg', 'src/content.json']) {
  const s = fs.readFileSync(path.join(SITE, a), 'utf8');
  for (const [re, label] of FORBIDDEN) { const m = s.match(re); if (m) note(a, `forbidden ${label}: "${m[0]}"`); }
  // unfinished-status wording: every string in content.json, and the tools' own strings
  if (a.endsWith('content.json')) {
    const walk = (v, p) => { if (typeof v === 'string') { for (const x of statusProblems(v)) note(a, `${p} reads as unfinished, ${x}`); } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${p}[${i}]`)); else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], p ? `${p}.${k}` : k); };
    walk(C, '');
  } else if (!a.endsWith('.css')) {
    for (const x of statusProblems(s)) note(a, 'reads as unfinished, ' + x);
  }
  // names: in content.json the members are listed under team and nowhere else; no other asset names them
  const leak = memberLeak(a.endsWith('content.json') ? JSON.stringify({ ...C, team: [] }) : s);
  if (leak) note(a, `a team member's name outside team in content.json: "${leak}"`);
  personalData(a, s);
  if (/https?:\/\/(?!www\.w3\.org)/.test(s) && !a.endsWith('content.json')) {
    const urls = s.match(/https?:\/\/[^\s"')]+/g).filter((u) => !u.startsWith('http://www.w3.org'));
    if (urls.length) note(a, 'URL in asset: ' + urls.join(', '));
  }
}
// wording fixed after the audit: source lines cite the review as "review with ... (team notes)", and the case study quotes a vendor question that is in the playbook
{
  const C = JSON.parse(fs.readFileSync(path.join(SITE, 'src/content.json'), 'utf8'));
  for (const [k, v] of Object.entries((C.sources && C.sources.perSection) || {})) {
    if (/reviewed by/i.test(v)) note('src/content.json', `sources.perSection.${k} says "reviewed by"; use "review with ... (team notes)"`);
  }
  const quoted = ((((C.caseStudy || {}).caught || [])[0] || {}).text || '').split(': ').slice(1).join(': ');
  const allQs = (C.vendor || []).flatMap((a) => a.questions);
  const quotedQs = quoted.split(/(?<=\?)\s+/).filter(Boolean);
  if (!quotedQs.length || !quotedQs.every((q) => allQs.includes(q))) note('src/content.json', 'caseStudy.caught[0] does not quote its vendor questions word for word');
  // the review cadence reads the same in the tier rules, the playbook track and the Next page; the privacy impact assessment is not shortened to PIA; one spelling of walk-through
  for (const k of ['quick', 'standard', 'full']) {
    const r = C.tiers[k].reviewShort;
    if (C.playbook.laneCells[k].Review !== r) note('src/content.json', `playbook.laneCells.${k}.Review differs from tiers.${k}.reviewShort`);
    if (!C.next.living[0].includes(r)) note('src/content.json', `next.living[0] does not give the ${k} review as tiers.${k}.reviewShort`);
  }
  if (/\bPIA\b/.test(JSON.stringify(C))) note('src/content.json', 'PIA is used; write privacy impact assessment');
  if (/walkthrough/i.test(JSON.stringify(C))) note('src/content.json', 'walkthrough: use walk-through');
}
// the source list: every address in it is rendered as a plain link on both pages that carry the whole list (no target, no rel), and the list is not left without links
for (const f of ['sources.html', 'report.html']) {
  const html = fs.readFileSync(path.join(SITE, f), 'utf8');
  for (const u of SOURCE_LINKS) {
    if (!html.includes(`<a href="${u.replace(/&/g, '&amp;')}">`)) note(f, 'source list address not rendered as a plain link: ' + u);
  }
}
if (SOURCE_LINKS.size === 0) note('src/content.json', 'the source list has no linked titles');
if (/\[[^\]]+\]\(http:/.test(JSON.stringify(C.sources.groups))) note('src/content.json', 'source list address is not https');
// buttons built by the script must not be able to submit a form
for (const b of fs.readFileSync(path.join(SITE, 'assets/tools.js'), 'utf8').matchAll(/<button\b[^>]*>/g)) {
  if (!/\stype="button"/.test(b[0])) note('assets/tools.js', 'button built by script without type="button": ' + b[0]);
}
// tools (13 Dec): every vendor question has an optional answer box that reaches the answers CSV and the blank CSV; task fields are restorable after Back
{
  const pb = parsed['playbook.html'] ? parsed['playbook.html'].html : '';
  const nq = (C.vendor || []).reduce((n, a) => n + a.questions.length, 0);
  const boxes = (pb.match(/<textarea id="vq-\d+-note"/g) || []).length;
  if (boxes !== nq) note('playbook.html', `${boxes} vendor answer boxes for ${nq} questions`);
  if (/id="vq-\d+-(owner|date)"[^>]*autocomplete="off"/.test(pb)) note('playbook.html', 'vendor task fields have autocomplete="off", so Back loses them');
  if (!C.csv.cols.includes('Answer or evidence')) note('src/content.json', 'csv.cols has no Answer or evidence column');
  const blank = fs.readFileSync(path.join(SITE, 'assets', C.csv.file), 'utf8').split('\r\n')[0];
  if (!/Answer or evidence/.test(blank)) note('assets/' + C.csv.file, 'blank CSV has no Answer or evidence column');
  for (const id of ['vendor-copy', 'vendor-clear', 'vendor-undo', 'log-download']) if (!pb.includes(`id="${id}"`)) note('playbook.html', 'missing control #' + id);
  // record field 5 is 'Tier, and why it isn't higher': the form needs a box for the reason, not only the tier
  if (!/<textarea id="log-f5-why" name="f5-why"/.test(pb)) note('playbook.html', 'record field 5 has no box for why the tier is not higher');
  // the bearing is handed to the record in browser storage, never in the address
  if (/playbook\.html\?(tier|maori)=/.test(fs.readFileSync(path.join(SITE, 'assets', 'tools.js'), 'utf8'))) note('assets/tools.js', 'the bearing is put in the page address');
}
// links that tools.js builds at run time: every target page and id must exist
{
  const tj = fs.readFileSync(path.join(SITE, 'assets', 'tools.js'), 'utf8');
  const exampleId = (k) => ((C.examples.items || []).find((e) => e.tier === k) || {}).id;
  // literal targets, such as playbook.html#fill-in-a-record and tiriti.html#maori-red-lines
  const want = [...new Set([...tj.matchAll(/([a-z]+\.html)#([a-z][a-z0-9-]*[a-z0-9])(?=["'])/g)].map((m) => m[1] + '#' + m[2]))];
  // targets built from the tier: playbook.html#tier-<tier> and examples.html#<the tier's example id>
  for (const k of ['quick', 'standard', 'full']) {
    if (tj.includes("playbook.html#tier-' + r.tier")) want.push('playbook.html#tier-' + k);
    if (tj.includes("examples.html#' + D.examples[r.tier]")) {
      if (!exampleId(k)) note('src/content.json', 'no worked example for the ' + k + ' tier, which the bearing card links to');
      else want.push('examples.html#' + exampleId(k));
    }
  }
  for (const need of ['playbook.html#fill-in-a-record', 'tiriti.html#maori-red-lines', 'playbook.html#tier-quick', 'examples.html#' + exampleId('quick')]) {
    if (!want.includes(need)) note('assets/tools.js', 'no longer builds the link ' + need + ' in the way this check reads it: update the check');
  }
  for (const w of want) {
    const [pg, id] = w.split('#');
    if (!idsByPage[pg] || !idsByPage[pg].has(id)) note('assets/tools.js', 'builds a link to ' + w + ', which does not exist');
  }
}
// the print running head in the stylesheet is a second copy of the draft line, which a rebuild does not update
if (!fs.readFileSync(path.join(SITE, 'assets/site.css'), 'utf8').includes(`${C.meta.title} · ${C.meta.draftLine}`)) note('assets/site.css', 'print running head does not match meta.title and meta.draftLine');
// the home page title says the site is for Proxima, not by it
if (!parsed['index.html'].html.includes(`<title>${C.meta.title} · ${C.meta.forLabel}`)) note('index.html', 'title does not use meta.forLabel');
// outside its status line, every Te Tiriti chip links to that status line
for (const [f, { html }] of Object.entries(parsed)) {
  const all = (html.match(/class="chip chip-tiriti"/g) || []).length;
  const ok = (html.match(/(?:href="(?:tiriti\.html)?#tiriti-status">|<a data-site href="https:\/\/[^"]+\/tiriti\.html#tiriti-status">|<p class="status-line" id="tiriti-status">)<span class="chip chip-tiriti"/g) || []).length;
  if (all !== ok) note(f, `${all - ok} Te Tiriti chip(s) not linked to the status line`);
}
// the compass framework: the draft key questions are gone everywhere; each core dimension shows five decisions and its target SDG rows; each sub-dimension has a definition
for (const f of [...pages, 'assets/compass-card.svg', 'assets/data.js', 'assets/vendor-questions.csv']) {
  const s = parsed[f] ? parsed[f].html : fs.readFileSync(path.join(SITE, f), 'utf8');
  const m = s.match(/key[\s\u00a0]+questions?/i) || s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').match(/key\s+questions?/i);
  if (m) note(f, `mentions "${m[0]}"; the framework no longer has key questions`);
}
{
  const SDG_ROWS = { P1: 3, P2: 2, P3: 3, P4: 2 };
  const DIM_KEYS = { core: ['angle', 'code', 'decisions', 'description', 'kind', 'name', 'question', 'sdgs', 'sources'], sub: ['angle', 'code', 'definition', 'kind', 'name'] };
  const allSourceLinks = new Set(C.sources.groups.flatMap((g) => g.items).flatMap((i) => [...i.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)].map((m) => m[1])));
  for (const d of C.dimensions) {
    const keys = Object.keys(d).sort().join();
    if (keys !== DIM_KEYS[d.kind].join()) note('src/content.json', `dimension ${d.code} has fields ${keys}; expected ${DIM_KEYS[d.kind].join()}`);
    if (d.kind === 'sub' && !(typeof d.definition === 'string' && d.definition.trim().length > 20)) note('src/content.json', `sub-dimension ${d.code} has no definition`);
    if (d.kind === 'core') {
      if (!Array.isArray(d.description) || d.description.length !== 2 || d.description.some((p) => !p.trim())) note('src/content.json', `core dimension ${d.code} does not have two description paragraphs`);
      if ((d.decisions || []).length !== 5 || d.decisions.some((x, i) => x.code !== `${d.code}D${i + 1}` || !x.name || !x.text)) note('src/content.json', `core dimension ${d.code} does not have five decisions ${d.code}D1 to ${d.code}D5`);
      if ((d.sdgs || []).length !== SDG_ROWS[d.code]) note('src/content.json', `core dimension ${d.code} has ${(d.sdgs || []).length} target SDGs; expected ${SDG_ROWS[d.code]}`);
      for (const src of d.sources || []) if (!allSourceLinks.has(src.link)) note('src/content.json', `source of ${d.code} not in the source list: ${src.title}`);
    }
  }
  for (const f of ['compass.html', 'report.html']) {
    const html = parsed[f].html;
    for (const d of C.dimensions) {
      const id = 'dim-' + d.code.toLowerCase();
      if (d.kind === 'core') {
        const sec = (html.match(new RegExp(`<section class="block dim-block" id="${id}"[\\s\\S]*?</section>`)) || [''])[0];
        if (!sec) { note(f, `no block for core dimension ${d.code}`); continue; }
        const dec = (sec.match(/<div class="decision"/g) || []).length;
        if (dec !== 5) note(f, `core dimension ${d.code} shows ${dec} decisions, not 5`);
        const tbody = (sec.match(/<tbody[\s\S]*?<\/tbody>/) || [''])[0];
        const rows = (tbody.match(/<tr\b/g) || []).length;
        if (rows !== SDG_ROWS[d.code]) note(f, `core dimension ${d.code} shows ${rows} target SDG rows, not ${SDG_ROWS[d.code]}`);
        if (!/class="sources"/.test(sec)) note(f, `core dimension ${d.code} block has no sources line`);
      } else {
        const def = html.match(new RegExp(`<div class="definition" id="${id}"><dt>[\\s\\S]*?</dt><dd>([\\s\\S]*?)</dd>`));
        if (!def || !def[1].replace(/<[^>]+>/g, '').trim()) note(f, `sub-dimension ${d.code} has no definition`);
      }
    }
  }
}

// downloads: every deliverable page links each of its export files, and the files are sound
const LOCAL_ADDR = /127\.0\.0\.1|localhost|file:\/|C:[\/]Users/i;
for (const [key, page] of [['framework', 'compass.html'], ['model', 'model.html'], ['playbook', 'playbook.html']]) {
  for (const x of C.exports[key].files) {
    if (!parsed[page].html.includes(`href="assets/${x.file}"`)) note(page, `no download link for ${x.file}`);
    const p = path.join(SITE, 'assets', x.file);
    if (!fs.existsSync(p)) { note(page, `${x.file} is missing (run node build/export.mjs)`); continue; }
    const buf = fs.readFileSync(p);
    if (x.kind === 'docx') {
      let parts;
      try { parts = unzipStored(buf); } catch (err) { note('assets/' + x.file, 'not a readable Word file: ' + err.message); continue; }
      for (const need of ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/styles.xml', 'word/numbering.xml', 'docProps/core.xml']) if (!parts[need]) note('assets/' + x.file, 'missing part ' + need);
      for (const [name, xml] of Object.entries(parts)) {
        for (const [re, label] of FORBIDDEN) { const m = xml.match(re); if (m) note(`assets/${x.file} ${name}`, `forbidden ${label}: "${m[0]}"`); }
        if (LOCAL_ADDR.test(xml)) note(`assets/${x.file} ${name}`, 'contains a local address');
        // the Word files carry no team member's name and no email address (the report, not the deliverables, names the authors)
        const leak = memberLeak(xml);
        if (leak) note(`assets/${x.file} ${name}`, `a team member's name: "${leak}"`);
        const mail = xml.match(EMAIL_RE);
        if (mail) note(`assets/${x.file} ${name}`, `email address: "${mail[0]}"`);
      }
      // te reo in a run must carry the Māori language tag, as lang="mi" does on the pages
      for (const r of (parts['word/document.xml'] || '').matchAll(/<w:r>([\s\S]*?)<\/w:r>/g)) {
        const text = [...r[1].matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('');
        if (MI_RE.test(text) && !r[1].includes('<w:lang w:val="mi-NZ"/>')) { note('assets/' + x.file, 'te reo without the Māori language tag: ' + text.match(MI_RE)[0]); break; }
      }
    }
    if (x.kind === 'pdf') {
      const s = buf.toString('latin1');
      if (!s.startsWith('%PDF-')) note('assets/' + x.file, 'not a PDF');
      if (LOCAL_ADDR.test(s)) note('assets/' + x.file, 'contains a local address');
      if (/HeadlessChrome|Skia\/PDF|Chromium/.test(s)) note('assets/' + x.file, 'names the browser that printed it');
    }
    if (x.kind === 'png' && buf.toString('latin1', 1, 4) !== 'PNG') note('assets/' + x.file, 'not a PNG');
  }
}
// the PDFs and the poster image were printed from the print pages as they are now
{
  const mf = path.join(SITE, 'assets', 'exports.json');
  const manifest = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : {};
  for (const job of EXPORT_JOBS(C)) {
    const m = manifest[job.page];
    if (!m || !m.files.includes(job.file)) note('assets/' + job.file, 'not exported yet (run node build/export.mjs)');
    else if (m.hash !== exportHash(SITE, job.page)) note('assets/' + job.file, `out of date: ${job.page} has changed since it was printed (run node build/export.mjs)`);
  }
}
// final status: the dates are the submission date, no file from the draft stage is linked or left in assets, and the team count is right
if (C.meta.date !== '15 December 2026' || C.meta.dateISO !== '2026-12-15' || C.meta.draftLine !== 'Final written piece, 15 December 2026') note('src/content.json', 'meta.date, meta.dateISO or meta.draftLine is not the final one (15 December 2026)');
for (const a of fs.readdirSync(path.join(SITE, 'assets'))) if (/-draft\./i.test(a)) note('assets/' + a, 'a file from the draft stage is still in assets');
for (const f of [...pages, 'assets/data.js', 'assets/exports.json', 'src/content.json']) {
  if (!fs.existsSync(path.join(SITE, f))) continue;
  const raw = fs.readFileSync(path.join(SITE, f), 'utf8');
  if (/-draft\.[a-z]{3,4}\b/i.test(raw)) note(f, 'names or links a "-draft" file');
  if (/seven(\s|&nbsp;)+students/i.test(raw)) note(f, '"seven students": the team is eight students from four universities');
}
// figure numbering is continuous in the report
const nums = [...parsed['report.html'].html.matchAll(/class="fig-num">Figure&nbsp;(\d+)\./g)].map((m) => +m[1]);
if (nums.join() !== nums.map((_, i) => i + 1).join()) note('report.html', 'figure numbers not 1..n in order: ' + nums.join(','));
// figure references: a {fig:key} token in content.json becomes "(Figure N)" in the report only and is dropped from every other output;
// no token survives in a built file, and every "(Figure N)" in the report's text names a figure the report has
{
  const outs = [...pages, 'assets/data.js', 'assets/vendor-questions.csv', 'assets/compass-card.svg'];
  for (const f of outs) if (fs.existsSync(path.join(SITE, f)) && fs.readFileSync(path.join(SITE, f), 'utf8').includes('{fig:')) note(f, 'a {fig:...} token was not replaced or removed');
  for (const x of Object.values(C.exports).filter((e) => e && Array.isArray(e.files)).flatMap((e) => e.files).filter((x) => x.kind === 'docx')) {
    const p = path.join(SITE, 'assets', x.file);
    if (!fs.existsSync(p)) continue;
    try { if (Object.values(unzipStored(fs.readFileSync(p))).some((xml) => xml.includes('{fig:'))) note('assets/' + x.file, 'a {fig:...} token reached the Word file'); } catch (err) { /* unreadable files are reported by the downloads check */ }
  }
  const have = new Set(nums);
  const refs = [...parsed['report.html'].html.replace(/<figcaption[\s\S]*?<\/figcaption>/g, '').matchAll(/\(Figure(?:&nbsp;|\s)(\d+)\)/g)].map((m) => +m[1]);
  for (const n of refs) if (!have.has(n)) note('report.html', `the text refers to Figure ${n}, which the report does not have`);
  // figures are first cited in the order they are numbered
  { const first = []; for (const n of refs) if (!first.includes(n)) first.push(n); for (let i = 1; i < first.length; i++) if (first[i] < first[i - 1]) note('report.html', `Figure ${first[i - 1]} is cited in the text before Figure ${first[i]}`); }
  for (const f of pages.filter((p) => p !== 'report.html')) if (/\(Figure(?:&nbsp;|\s)\d+\)/.test(parsed[f].html.replace(/<figcaption[\s\S]*?<\/figcaption>/g, ''))) note(f, 'a "(Figure N)" reference outside the report: figure numbers in the text belong to the report');
}
// fix round 4: the record form says at its top what a bearing's record link did; pages with a rail list their sections for narrow screens;
// the report keeps its own Contents and does not link to itself
{
  const pb = parsed['playbook.html'].html;
  const ia = pb.indexOf('id="log-arrival"'), i1 = pb.indexOf('id="log-f1"');
  if (ia < 0 || i1 < 0 || ia > i1 || pb.split('id="log-arrival"').length !== 2) note('playbook.html', 'the record form needs one #log-arrival line above field 1');
  for (const f of pages) {
    const html = parsed[f].html;
    const rail = html.match(/<aside class="rail"[\s\S]*?<\/aside>/);
    const toc = html.match(/<details class="page-toc">[\s\S]*?<\/details>/);
    if (f === 'report.html') {
      if (toc) note(f, 'the report has its Contents list, so it needs no second section list');
      if (rail && /href="report\.html"/.test(rail[0])) note(f, 'the report links to itself from its rail');
      continue;
    }
    if (rail && !toc) note(f, 'a page with a rail needs the section list for narrow screens (.page-toc)');
    if (rail && toc) {
      const n1 = (rail[0].match(/<ol>[\s\S]*?<\/ol>/) || [''])[0].split('<li>').length - 1, n2 = toc[0].split('<li>').length - 1;
      if (n1 !== n2) note(f, `the narrow-screen section list has ${n2} entries and the rail has ${n1}`);
    }
    if (!rail && toc) note(f, 'a section list without a rail');
  }
}
// the report reads as a report: a title block, then the numbered sections in the order of content.json, then the sources
{
  const html = parsed['report.html'].html;
  const secs = [...html.matchAll(/<h2 id="([^"]+)"><span class="sec-num">(\d\d)<\/span>/g)].map((m) => m[2] + ' ' + m[1]);
  const want = C.report.sections.map((s, i) => String(i + 1).padStart(2, '0') + ' ' + s.id);
  if (secs.join() !== want.join()) note('report.html', 'numbered sections are not those of report.sections, in order: ' + secs.join(', '));
  if (want.length !== 11 || want[0] !== '01 executive-summary' || want[9] !== '10 recommendations' || want[10] !== '11 about-this-report') note('src/content.json', 'report.sections is not the eleven sections from 01 Executive summary to 11 About this report');
  if (!html.includes('<div class="page-head title-block">') || !html.includes(`<h1 id="top-heading">${C.report.title}</h1>`)) note('report.html', 'no title block with the report title');
  if (/<div class="page-head title-block">[\s\S]*?<img\b[\s\S]*?<\/div>/.test(html.split('<section')[0])) note('report.html', 'the title block holds an image');
  if ((html.match(/id="rec-\d+"/g) || []).length !== C.next.recs.length) note('report.html', 'the recommendations table does not have one row per recommendation');
}
// the statement on generative AI is printed once on About this report and once in the report, word for word, under its heading
for (const f of ['about.html', 'report.html']) {
  const html = parsed[f].html;
  const n = html.split(`<p>${C.about.ai}</p>`).length - 1;
  if (n !== 1) note(f, `the statement on generative AI appears ${n} times as written in about.ai; expected once`);
  if (!new RegExp(`<h[23] id="how-we-used-generative-ai">${escRe(C.about.aiHeading)}</h[23]><p>`).test(html)) note(f, 'the statement on generative AI does not follow its heading');
}
// team photos: square, sized, lazy, with empty alt (the name beside each photo is its caption); print pages carry no photo
for (const [f, { html }] of Object.entries(parsed)) {
  for (const img of html.matchAll(/<img\b[^>]*class="team-photo"[^>]*>/g)) {
    if (!/\salt=""/.test(img[0]) || !/\swidth="\d+"/.test(img[0]) || !/\sheight="\d+"/.test(img[0]) || !/\sloading="lazy"/.test(img[0])) note(f, 'team photo without empty alt, width, height or loading="lazy": ' + img[0]);
  }
  if (f.startsWith('print-') && /assets\/team\//.test(html)) note(f, 'a print page holds a team photo');
}

console.log(`Checked ${pages.length} pages; ${nums.length} figures in the report.`);
if (problems.length) { console.log(problems.join('\n')); process.exit(1); }
console.log('No problems found.');
