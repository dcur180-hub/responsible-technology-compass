// Turns the main content of a print page (HTML made by build.mjs) into an editable Word file (.docx).
// Node built-ins only. The zip is stored, not compressed, so the tests can read the XML directly,
// and every date in it is fixed, so a rebuild with the same words gives the same bytes.
import zlib from 'node:zlib';

/* ---------- a small HTML reader (enough for the pages this build writes) ---------- */
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#'
  ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1))
  : (ENT[e.toLowerCase()] ?? m));

export function parseHTML(html) {
  const root = { tag: '#root', attrs: {}, children: [] };
  const stack = [root];
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    const top = stack[stack.length - 1];
    if (m[5] != null) { top.children.push({ text: decode(m[5]) }); continue; }
    if (!m[2]) continue; // comment
    const tag = m[2].toLowerCase();
    if (m[1]) {
      const i = stack.map((n) => n.tag).lastIndexOf(tag);
      if (i > 0) stack.length = i;
      continue;
    }
    const attrs = {};
    for (const a of m[3].matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    const node = { tag, attrs, children: [] };
    top.children.push(node);
    if (!VOID.has(tag) && !m[4]) stack.push(node);
  }
  return root;
}
const cls = (n) => (n.attrs && n.attrs.class ? n.attrs.class.split(/\s+/) : []);
const hasCls = (n, c) => cls(n).includes(c);
const textOf = (n) => n.text != null ? n.text : (n.tag === 'svg' ? '' : n.children.map(textOf).join(''));

/* ---------- XML helpers ---------- */
const x = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const XMLHEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/* ---------- HTML to WordprocessingML ---------- */
const INLINE = new Set(['a', 'abbr', 'b', 'br', 'cite', 'code', 'em', 'i', 'img', 'q', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'mark', 'svg', 'label', 'output', 'input']);
const SKIP = new Set(['svg', 'script', 'style', 'button', 'input', 'textarea', 'select', 'noscript', 'template', 'nav', 'img', 'hr']);
const PSTYLE = { lede: 'Lede', sources: 'Sources', note: 'Note', hint: 'Note', muted: 'Note', 'page-kicker': 'Kicker', kicker: 'Kicker', 'fig-note': 'Note', 'cover-sub': 'Subtitle', 'cover-meta': 'Note', 'part-head': 'Term' };

function skipped(n) {
  if (n.text != null) return false;
  if (SKIP.has(n.tag)) return true;
  const a = n.attrs;
  return 'hidden' in a || 'data-js' in a || hasCls(n, 'screen-only') || hasCls(n, 'no-docx') || (hasCls(n, 'visually-hidden') && n.tag !== 'caption');
}

function makeConverter({ site }) {
  const rels = []; // external hyperlinks
  const relId = (href) => { let i = rels.indexOf(href); if (i < 0) { rels.push(href); i = rels.length - 1; } return 'rIdL' + (i + 1); };
  let nextNum = 2; const orderedNums = []; // num 1 is bullets; every ordered list gets its own num so it restarts at 1

  function runs(nodes, fmt = {}) {
    let out = '';
    for (const n of nodes) {
      if (n.text != null) {
        const s = n.text.replace(/[ \t\r\n]+/g, ' ');
        if (!s) continue;
        const rpr = (fmt.link ? '<w:rStyle w:val="Hyperlink"/>' : '') + (fmt.b ? '<w:b/><w:bCs/>' : '') + (fmt.i ? '<w:i/><w:iCs/>' : '') + (fmt.sz ? `<w:sz w:val="${fmt.sz}"/><w:szCs w:val="${fmt.sz}"/>` : '') + (fmt.lang ? `<w:lang w:val="${fmt.lang}"/>` : '');
        out += `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${x(s)}</w:t></w:r>`;
        continue;
      }
      if (skipped(n) && !(n.tag === 'input' && n.attrs.type === 'checkbox')) continue;
      if (n.tag === 'input') { out += runs([{ text: '☐ ' }], fmt); continue; }
      if (n.tag === 'br') { out += '<w:r><w:br/></w:r>'; continue; }
      const f = { ...fmt };
      if (n.tag === 'strong' || n.tag === 'b' || hasCls(n, 'chip') || hasCls(n, 'fig-num') || hasCls(n, 'sources-label') || hasCls(n, 'field-label')) f.b = true;
      if (n.tag === 'em' || n.tag === 'i' || n.tag === 'cite') f.i = true;
      if (n.attrs.lang === 'mi') f.lang = 'mi-NZ';
      if (n.tag === 'a') {
        const href = n.attrs.href || '';
        if (/^https?:\/\//.test(href)) { out += `<w:hyperlink r:id="${relId(href)}">${runs(n.children, { ...f, link: true })}</w:hyperlink>`; continue; }
      }
      out += runs(n.children, f);
      if (hasCls(n, 'chip')) out += runs([{ text: ' ' }], fmt);
    }
    return out;
  }

  function para(nodes, { style, num, ilvl = 0, keepNext, ind, align, pageBreak } = {}) {
    let r = runs(nodes);
    // trim the white space HTML would collapse at the edges of a block
    r = r.replace(/^(<w:r>(?:<w:rPr>.*?<\/w:rPr>)?<w:t xml:space="preserve">) /, '$1').replace(/ (<\/w:t><\/w:r>)$/, '$1');
    if (!r.replace(/<[^>]+>/g, '').trim() && !/<w:br\/>/.test(r)) return '';
    const ppr = (style ? `<w:pStyle w:val="${style}"/>` : '') + (keepNext ? '<w:keepNext/>' : '') + (pageBreak ? '<w:pageBreakBefore/>' : '') +
      (num ? `<w:numPr><w:ilvl w:val="${ilvl}"/><w:numId w:val="${num}"/></w:numPr>` : '') +
      (ind ? `<w:ind w:left="${ind}"/>` : '') + (align ? `<w:jc w:val="${align}"/>` : '');
    return `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${r}</w:p>`;
  }

  function blocks(children, ctx = {}) {
    const out = [];
    let inline = [];
    const flush = () => {
      if (inline.length) {
        const first = ctx.list && !ctx.list.used;
        const p = para(inline, first ? { style: 'ListParagraph', num: ctx.list.num, ilvl: ctx.list.ilvl } : ctx.list ? { style: 'ListParagraph', ind: 720 * (ctx.list.ilvl + 1) } : { style: ctx.style, ind: ctx.ind });
        if (p) { out.push(p); if (first) ctx.list.used = true; }
      }
      inline = [];
    };
    for (const n of children) {
      if (n.text != null || (INLINE.has(n.tag) && !skipped(n)) || (n.tag === 'input' && n.attrs.type === 'checkbox')) { inline.push(n); continue; }
      flush();
      if (skipped(n)) continue;
      out.push(...block(n, ctx));
    }
    flush();
    return out;
  }

  function block(n, ctx) {
    const tag = n.tag;
    const h = /^h([1-6])$/.exec(tag);
    if (h) {
      const lvl = +h[1];
      const style = lvl === 1 ? 'Title' : 'Heading' + Math.min(lvl - 1, 3);
      return [para(n.children, { style, keepNext: true, pageBreak: hasCls(n, 'docx-break') })];
    }
    if (tag === 'p' || tag === 'figcaption' || tag === 'dt' || tag === 'summary') {
      let style = ctx.style;
      for (const c of cls(n)) if (PSTYLE[c]) style = PSTYLE[c];
      if (tag === 'figcaption') style = 'Caption';
      if (tag === 'dt' || tag === 'summary') style = 'Term';
      if (ctx.list) return blocks(n.children, ctx);
      return [para(n.children, { style, ind: ctx.ind, keepNext: tag === 'dt' || hasCls(n, 'part-head'), pageBreak: hasCls(n, 'docx-break') })];
    }
    if (tag === 'dd') return blocks(n.children, { ...ctx, ind: (ctx.ind || 0) + 360 });
    if (tag === 'blockquote') return blocks(n.children, { ...ctx, style: 'Quote' });
    if (tag === 'ul' && hasCls(n, 'ticks')) {
      // a checklist: each item already starts with its tick box, so no bullet
      return n.children.filter((li) => li.text == null && !skipped(li)).flatMap((li) => blocks(li.children, { ...ctx, style: undefined, ind: (ctx.ind || 0) + 284 }));
    }
    if (tag === 'ul' || tag === 'ol') {
      const ilvl = ctx.list ? Math.min(ctx.list.ilvl + 1, 2) : 0;
      let num = 1;
      if (tag === 'ol') { num = nextNum++; orderedNums.push(num); }
      const out = [];
      for (const li of n.children) {
        if (li.text != null) continue;
        if (skipped(li)) continue;
        out.push(...blocks(li.children, { ...ctx, style: undefined, ind: undefined, list: { num, ilvl, used: false } }));
      }
      return out;
    }
    if (tag === 'table') return [table(n)];
    if (tag === 'figure') {
      const out = [];
      for (const c of n.children) {
        if (c.text != null || skipped(c)) continue;
        if (hasCls(c, 'fig-body')) {
          const graphic = !textOf(c).trim() || c.children.some((k) => k.tag === 'svg' || k.tag === 'img');
          if (!graphic) out.push(...blocks(c.children, ctx));
        } else out.push(...block(c, ctx));
      }
      return out;
    }
    if (tag === 'caption') return [];
    return blocks(n.children, ctx);
  }

  function table(n) {
    const rows = [];
    let caption = '';
    const widths = (n.attrs['data-docx-widths'] || '').split(',').map(Number).filter(Boolean);
    const walk = (k, head) => {
      for (const c of k.children) {
        if (c.text != null) continue;
        if (c.tag === 'caption') caption = textOf(c).replace(/\s+/g, ' ').trim();
        else if (c.tag === 'thead') walk(c, true);
        else if (c.tag === 'tbody' || c.tag === 'tfoot') walk(c, false);
        else if (c.tag === 'tr') rows.push({ head: head || c.children.every((d) => d.text != null || d.tag === 'th') && rows.length === 0 && head !== false, cells: c.children.filter((d) => d.tag === 'td' || d.tag === 'th') });
      }
    };
    walk(n, undefined);
    const cols = Math.max(1, ...rows.map((r) => r.cells.reduce((s, c) => s + (+c.attrs.colspan || 1), 0)));
    const total = 9638; // A4 width less the margins, in twentieths of a point
    // without set widths: each column gets room for its longest word (about 120 twips a character in bold
    // 10 pt, plus the cell margins), and the width left over is shared by average text length, capped at 60
    if (widths.length !== cols) {
      const min = [], weight = [];
      for (let i = 0; i < cols; i++) {
        const texts = rows.map((r) => r.cells.length === cols ? textOf(r.cells[i]).replace(/\s+/g, ' ').trim() : '').filter(Boolean);
        min.push(Math.max(4, ...texts.flatMap((s) => s.split(' ').map((w) => w.length))) * 120 + 240);
        weight.push(Math.max(4, Math.min(60, texts.length ? texts.reduce((a, s) => a + s.length, 0) / texts.length : 4)));
      }
      const spare = Math.max(0, total - min.reduce((a, b) => a + b, 0));
      const wsum = weight.reduce((a, b) => a + b, 0);
      widths.length = 0;
      widths.push(...min.map((m, i) => m + spare * weight[i] / wsum));
    }
    const pct = widths.map((w) => w / widths.reduce((a, b) => a + b, 0));
    const tw = pct.map((p) => Math.round(total * p));
    const grid = tw.map((w) => `<w:gridCol w:w="${w}"/>`).join('');
    let col = 0;
    const tr = rows.map((r) => {
      col = 0;
      const cells = r.cells.map((c) => {
        const span = +c.attrs.colspan || 1;
        const w = tw.slice(col, col + span).reduce((a, b) => a + b, 0); col += span;
        const ps = blocks(c.children, { style: r.head || c.tag === 'th' ? 'TableHead' : 'TableText' }).filter(Boolean);
        const body = ps.length ? ps.join('') : '<w:p><w:pPr><w:pStyle w:val="TableText"/></w:pPr></w:p>';
        return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${r.head ? '<w:shd w:val="clear" w:color="auto" w:fill="E8F0EF"/>' : ''}</w:tcPr>${body}</w:tc>`;
      }).join('');
      return `<w:tr><w:trPr><w:cantSplit/>${r.head ? '<w:tblHeader/>' : ''}</w:trPr>${cells}</w:tr>`;
    }).join('');
    return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="${total}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>${caption ? `<w:tblCaption w:val="${x(caption)}"/>` : ''}</w:tblPr><w:tblGrid>${grid}</w:tblGrid>${tr}</w:tbl><w:p><w:pPr><w:pStyle w:val="TableAfter"/></w:pPr></w:p>`;
  }

  return { blocks, rels, orderedNums: () => orderedNums };
}

/* ---------- package parts ---------- */
function stylesXML(lang) {
  const teal = '0B4F54';
  const ps = (id, name, { based = 'Normal', next, rpr = '', ppr = '', q = false } = {}) =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/>${based ? `<w:basedOn w:val="${based}"/>` : ''}${next ? `<w:next w:val="${next}"/>` : ''}${q ? '<w:qFormat/>' : ''}${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}</w:style>`;
  return XMLHEAD + `<w:styles ${NS}>
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="${lang}" w:eastAsia="${lang}" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
${ps('Title', 'Title', { next: 'Normal', q: true, ppr: '<w:spacing w:before="0" w:after="160"/>', rpr: `<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:b/><w:color w:val="${teal}"/><w:sz w:val="48"/><w:szCs w:val="48"/>` })}
${ps('Subtitle', 'Subtitle', { next: 'Normal', q: true, ppr: '<w:spacing w:after="200"/>', rpr: '<w:sz w:val="28"/><w:szCs w:val="28"/>' })}
${ps('Heading1', 'heading 1', { next: 'Normal', q: true, ppr: '<w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/>', rpr: `<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:b/><w:color w:val="${teal}"/><w:sz w:val="32"/><w:szCs w:val="32"/>` })}
${ps('Heading2', 'heading 2', { next: 'Normal', q: true, ppr: '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/>', rpr: `<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/><w:b/><w:color w:val="${teal}"/><w:sz w:val="26"/><w:szCs w:val="26"/>` })}
${ps('Heading3', 'heading 3', { next: 'Normal', q: true, ppr: '<w:keepNext/><w:spacing w:before="200" w:after="60"/><w:outlineLvl w:val="2"/>', rpr: '<w:b/><w:sz w:val="23"/><w:szCs w:val="23"/>' })}
${ps('Lede', 'Lede', { rpr: '<w:sz w:val="25"/><w:szCs w:val="25"/>' })}
${ps('Kicker', 'Kicker', { rpr: `<w:b/><w:color w:val="${teal}"/><w:sz w:val="19"/><w:szCs w:val="19"/>` })}
${ps('Note', 'Note', { rpr: '<w:color w:val="4A4A4A"/><w:sz w:val="19"/><w:szCs w:val="19"/>' })}
${ps('Sources', 'Sources', { ppr: '<w:spacing w:before="120"/>', rpr: '<w:color w:val="444444"/><w:sz w:val="17"/><w:szCs w:val="17"/>' })}
${ps('Caption', 'caption', { next: 'Normal', q: true, ppr: '<w:spacing w:after="200"/>', rpr: '<w:color w:val="333333"/><w:sz w:val="18"/><w:szCs w:val="18"/>' })}
${ps('Quote', 'Quote', { next: 'Normal', q: true, ppr: '<w:ind w:left="567" w:right="567"/>', rpr: '<w:i/><w:iCs/>' })}
${ps('Term', 'Term', { ppr: '<w:keepNext/><w:spacing w:before="120" w:after="40"/>', rpr: '<w:b/><w:bCs/>' })}
${ps('ListParagraph', 'List Paragraph', { q: true, ppr: '<w:spacing w:after="60"/><w:ind w:left="720"/><w:contextualSpacing/>' })}
${ps('TableText', 'Table Text', { ppr: '<w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/>', rpr: '<w:sz w:val="19"/><w:szCs w:val="19"/>' })}
${ps('TableHead', 'Table Heading', { based: 'TableText', rpr: '<w:b/><w:bCs/>' })}
${ps('TableAfter', 'Table After', { ppr: '<w:spacing w:after="60" w:line="120" w:lineRule="auto"/>', rpr: '<w:sz w:val="8"/><w:szCs w:val="8"/>' })}
${ps('Footer', 'footer', { rpr: '<w:color w:val="555555"/><w:sz w:val="16"/><w:szCs w:val="16"/>' })}
<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style>
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="${teal}"/><w:u w:val="single"/></w:rPr></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:basedOn w:val="TableNormal"/><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="8A9A99"/><w:left w:val="single" w:sz="4" w:space="0" w:color="8A9A99"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="8A9A99"/><w:right w:val="single" w:sz="4" w:space="0" w:color="8A9A99"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="8A9A99"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="8A9A99"/></w:tblBorders></w:tblPr></w:style>
<w:style w:type="numbering" w:default="1" w:styleId="NoList"><w:name w:val="No List"/><w:semiHidden/></w:style>
</w:styles>`;
}

function numberingXML(orderedNums) {
  const lvl = (i, fmt, text, left) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${text}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${left}" w:hanging="360"/></w:pPr>${fmt === 'bullet' ? '<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr>' : ''}</w:lvl>`;
  const bullets = `<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${lvl(0, 'bullet', '•', 720)}${lvl(1, 'bullet', '◦', 1080)}${lvl(2, 'bullet', '▪', 1440)}</w:abstractNum>`;
  const decimal = `<w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${lvl(0, 'decimal', '%1.', 720)}${lvl(1, 'lowerLetter', '%2.', 1080)}${lvl(2, 'lowerRoman', '%3.', 1440)}</w:abstractNum>`;
  const nums = '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>' +
    orderedNums.map((n) => `<w:num w:numId="${n}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`).join('');
  return XMLHEAD + `<w:numbering ${NS}>${bullets}${decimal}${nums}</w:numbering>`;
}

/* ---------- zip (stored) ---------- */
function zip(files, dateISO) {
  const d = new Date(dateISO + 'T00:00:00Z');
  const dosTime = 0;
  const dosDate = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  const locals = []; const centrals = []; let offset = 0;
  for (const [name, content] of files) {
    const data = Buffer.from(content, 'utf8');
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = zlib.crc32(data) >>> 0;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8);
    lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nameBuf.length, 26); lh.writeUInt16LE(0, 28);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(0, 10);
    ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, nameBuf, data); centrals.push(ch, nameBuf);
    offset += 30 + nameBuf.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

/** Reads a stored zip back into { name: text } (used by the tests). */
export function unzipStored(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('not a zip');
  const count = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('bad central directory');
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    const lnlen = buf.readUInt16LE(off + 26), lxlen = buf.readUInt16LE(off + 28);
    const raw = buf.subarray(off + 30 + lnlen + lxlen, off + 30 + lnlen + lxlen + size);
    if (method !== 0) throw new Error(name + ' is compressed');
    if ((zlib.crc32(raw) >>> 0) !== buf.readUInt32LE(p + 16)) throw new Error(name + ' fails its checksum');
    out[name] = raw.toString('utf8');
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

/**
 * html: the inner HTML of <main> on a print page.
 * meta: { title, subject, creator, lang, dateISO, footer }
 */
export function htmlToDocx(html, meta) {
  const conv = makeConverter({});
  const body = conv.blocks(parseHTML(html).children).filter(Boolean).join('\n');
  const lang = meta.lang || 'en-NZ';
  const linkRels = conv.rels.map((href, i) => `<Relationship Id="rIdL${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${x(href)}" TargetMode="External"/>`).join('');
  const sect = '<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
  const when = meta.dateISO + 'T00:00:00Z';
  const files = [
    ['[Content_Types].xml', XMLHEAD + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>'],
    ['_rels/.rels', XMLHEAD + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'],
    ['docProps/core.xml', XMLHEAD + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x(meta.title)}</dc:title><dc:subject>${x(meta.subject || '')}</dc:subject><dc:creator>${x(meta.creator || '')}</dc:creator><dc:language>${lang}</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${when}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${when}</dcterms:modified></cp:coreProperties>`],
    ['word/_rels/document.xml.rels', XMLHEAD + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${linkRels}</Relationships>`],
    ['word/document.xml', XMLHEAD + `<w:document ${NS}><w:body>\n${body}\n${sect}</w:body></w:document>`],
    ['word/styles.xml', stylesXML(lang)],
    ['word/numbering.xml', numberingXML(conv.orderedNums())],
    ['word/settings.xml', XMLHEAD + `<w:settings ${NS}><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
    ['word/footer1.xml', XMLHEAD + `<w:ftr ${NS}><w:p><w:pPr><w:pStyle w:val="Footer"/></w:pPr><w:r><w:t xml:space="preserve">${x(meta.footer || meta.title)} · page </w:t></w:r><w:fldSimple w:instr=" PAGE "><w:r><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`]
  ];
  return zip(files, meta.dateISO);
}
