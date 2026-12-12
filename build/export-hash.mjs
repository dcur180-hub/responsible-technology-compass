// What a PDF or PNG export is made from: the print page plus the local files it loads.
// export.mjs records this hash when it prints; tests/check-site.mjs fails when the page has changed since.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const EXPORT_JOBS = (C) => [
  { page: C.exports.framework.page, kind: 'pdf', file: C.exports.framework.files.find((f) => f.kind === 'pdf').file },
  { page: C.exports.playbook.page, kind: 'pdf', file: C.exports.playbook.files.find((f) => f.kind === 'pdf').file },
  { page: C.exports.model.page, kind: 'pdf', file: C.exports.model.files.find((f) => f.kind === 'pdf').file },
  { page: C.exports.model.page, kind: 'png', file: C.exports.model.files.find((f) => f.kind === 'png').file }
];

// Text files are hashed with CRLF turned into LF, so the hash does not depend on how git checked them out.
const TEXT = /\.(html|css|js|mjs|json|svg|csv)$/i;
const read = (p) => TEXT.test(p) ? Buffer.from(fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n')) : fs.readFileSync(p);

export function exportHash(site, page) {
  const html = read(path.join(site, page)).toString('utf8');
  const h = crypto.createHash('sha256').update(html);
  const local = new Set();
  for (const m of html.matchAll(/<(?:img|script)\b[^>]*\ssrc="([^"]+)"|<link\b[^>]*\shref="([^"]+)"/g)) {
    const u = (m[1] || m[2]).split('?')[0];
    if (!/^[a-z]+:|^\/\//i.test(u)) local.add(u);
  }
  for (const u of [...local].sort()) {
    const p = path.join(site, u);
    h.update('\n' + u + '\n');
    h.update(fs.existsSync(p) ? read(p) : 'missing:' + u);
  }
  return h.digest('hex');
}
