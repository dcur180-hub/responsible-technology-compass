// Checks assets/triage.js against every row of tests/triage-cases.md.
// Run from the folder that holds index.html: node tests/run-triage-tests.cjs
'use strict';
const fs = require('fs');
const path = require('path');
const triage = require(path.join(__dirname, '..', 'assets', 'triage.js'));

const md = fs.readFileSync(path.join(__dirname, 'triage-cases.md'), 'utf8');
const rows = md.split('\n').filter((l) => /^\| \d+ \|/.test(l));
const answer = { '—': null, 'Involved': 'involved', 'Not involved': 'not', 'Unclear': 'unclear', 'Yes': 'yes', 'No': 'no', 'Unsure': 'unsure' };
const request = { 'No': 'none', 'At least Standard': 'standard', 'Full': 'full' };
const qName = { maori: 'Q1', std: 'Q2', full: 'Q3' };
const yn = (b) => (b ? 'yes' : 'no');

let failed = 0;
for (const line of rows) {
  const c = line.split('|').slice(1, -1).map((x) => x.trim());
  const [n, m, s, f, client, bearing, held, unsure, raisedClient, cannot, todo] = c;
  const r = triage.bearing({ maori: answer[m], std: answer[s], full: answer[f], client: request[client] });
  let got;
  if (!r.ready) {
    got = ['none', '—', '—', '—', '—', r.missing.map((k) => qName[k]).join(' ')];
  } else {
    const name = r.tier.charAt(0).toUpperCase() + r.tier.slice(1);
    got = [name, yn(r.held), yn(r.raisedByUnsure), yn(r.raisedByClient), yn(r.clientCannot), '—'];
  }
  const want = [bearing, held, unsure, raisedClient, cannot, todo];
  if (got.join('|') !== want.join('|')) {
    failed++;
    console.log(`FAIL row ${n}: ${m} / ${s} / ${f} / client ${client}\n  want ${want.join(' | ')}\n  got  ${got.join(' | ')}`);
  }
}
console.log(`${rows.length - failed} of ${rows.length} triage cases pass.`);
process.exit(failed ? 1 : 0);
