// Models 2 and 3 as static figures: the systems map, ask and do, and the two halves of the decision tree.
// Each function returns the inside of one figure; the caller wraps it with figure(key, inner).
// M is C.model (it holds M.systems and M.tree), h is { esc, t }, C is the whole content object.

const sr = (h, s) => (s ? `<span class="mf-sr">${h.t(s)}</span>` : '');
const head = (h, n, name) => `<p class="mf-step-head"><span class="mf-n">${n}</span> ${h.t(name)}</p>`;
const stepName = (C, i) => C.playbook.steps[i].name;
const dims = (C, kind) => C.dimensions.filter((d) => d.kind === kind).map((d) => d.name);
const trigger = (C) => C.triage.questions.find((q) => q.key === 'maori').text;

/** Model 2: the decision as a loop, from the Māori data trigger to review and back. */
export function figSystems(M, h, C) {
  const s = M.systems;
  const node = (cls, tag, title, body) => `<li class="mf-node ${cls}"><p class="mf-tag">${h.t(tag)}</p><p class="mf-head">${h.t(title)}</p>${body}</li>`;
  return `<div class="mf-sys">
<p class="mf-trigger"><strong>${h.t(s.triggerLabel)}</strong> <span>‘${h.t(trigger(C))}’</span></p>
<ol class="mf-loop">
${node('mf-start', s.startTag, s.startHead, `<p>${h.t(s.startText)}</p>`)}
${node('mf-assess', s.assessTag, s.assessHead, `<ul class="mf-chips">${s.subOrder.map((n) => `<li>${h.t(n)}</li>`).join('')}</ul><p class="mf-note">${h.t(s.assessNote)}</p>`)}
${node('mf-end', s.endTag, s.endHead, `<ul class="mf-qs">${s.endQuestions.map((q) => `<li>${h.t(q)}</li>`).join('')}</ul>`)}
</ol>
<p class="mf-return"><span class="mf-return-label"><svg class="icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M13 8a5 5 0 1 1-1.6-3.7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14.5 1.5v4.5H10z" fill="currentColor"/></svg> ${h.t(s.loopBack)}${sr(h, s.loopBackSr)}</span></p>
</div>`;
}

/** Model 2: one question and one action for each core dimension. */
export function figAskDo(M, h) {
  const a = M.systems.askdo;
  return `<dl class="mf-askdo">${a.rows.map((r) => `<div class="mf-ad-row"><dt>${h.t(r.dim)}</dt><dd class="mf-ask"><span class="mf-k">${h.t(a.askLabel)}</span> ${h.t(r.ask)}</dd><dd class="mf-do"><span class="mf-k">${h.t(a.doLabel)}</span> ${h.t(r.do)}</dd></div>`).join('')}</dl>`;
}

/** Model 3, steps 1 to 3: the triggers set the tier, then Evaluate and Prioritise. */
export function figTreeTier(M, h, C) {
  const d = M.tree;
  const tier = (k) => `<p class="mf-tier mf-t-${k}"><strong>${h.t(C.tiers[k].name)}</strong> (${h.esc(d.tierCodes[k])})</p>`;
  const out = (label, k, cls = '') => `<div class="mf-out ${cls}"><span class="mf-arrow">${label ? h.t(label) : ''}</span>${tier(k)}</div>`;
  return `<div class="mf-tree">
<ol class="mf-steps mf-steps-3">
<li class="mf-step mf-identify">${head(h, '01', stepName(C, 0))}
<div class="mf-idgrid">
<p class="mf-q0">${h.t(trigger(C))}</p>
<p class="mf-edge mf-e-not">${h.t(d.notInvolved)}</p>
<p class="mf-edge mf-e-inv">${h.t(d.involved)}${sr(h, d.involvedSr)}</p>
<p class="mf-q mf-q1">${h.t(d.fullQ)}</p>
${out(d.yes, 'full', 'mf-o1')}
<p class="mf-edge mf-no1">${h.t(d.no)}</p>
<p class="mf-q mf-q2">${h.t(d.standardQ)}</p>
${out(d.yes, 'standard', 'mf-o2')}
<p class="mf-edge mf-elbow">${h.t(d.no)}</p>
${out('', 'quick', 'mf-o3')}
</div></li>
<li class="mf-step mf-evaluate">${head(h, '02', stepName(C, 1))}
<p class="mf-sublabel">${h.t(d.coreLabel)}</p><ul class="mf-core">${dims(C, 'core').map((n) => `<li>${h.t(n)}</li>`).join('')}</ul>
<p class="mf-sublabel">${h.t(d.subLabel)}</p><ul class="mf-chips mf-chips-2">${dims(C, 'sub').map((n) => `<li>${h.t(n)}</li>`).join('')}</ul></li>
<li class="mf-step mf-prioritise">${head(h, '03', stepName(C, 2))}
<p>${h.t(d.prioritise)}</p><p class="mf-note">${h.t(d.nextPart)}</p></li>
</ol></div>`;
}

/** Model 3, steps 4 and 5: red lines first, four questions to an outcome, then Review. */
export function figTreeOutcome(M, h, C) {
  const d = M.tree;
  const oc = ['go', 'cond', 'notnow', 'no'];
  const rungs = d.respond.map((r, i) => `<li class="mf-rung"><p class="mf-q">${h.t(r.q)}</p>
<div class="mf-out"><span class="mf-arrow">${h.t(d.yes)}</span><div class="mf-outcome mf-oc-${oc[i]}"><p class="mf-oc-name">${h.t(C.playbook.outcomes[i])}</p><p>${h.t(r.meaning)}</p>${r.toReview ? `<p class="mf-then">${h.t(d.thenReview)}</p>` : ''}</div></div>
<p class="mf-edge mf-no">${h.t(d.no)}</p></li>`).join('\n');
  return `<div class="mf-tree">
<ol class="mf-steps mf-steps-2" start="4">
<li class="mf-step mf-respond">${head(h, '04', stepName(C, 3))}
<p class="mf-intro">${h.t(d.respondIntro)}</p>
<ol class="mf-ladder">
${rungs}
<li class="mf-rung mf-rung-end"><p class="mf-q mf-recheck">${h.t(d.recheck)}</p></li>
</ol></li>
<li class="mf-step mf-review">${head(h, '05', stepName(C, 4))}
<p class="mf-when">${h.t(d.reviewWhen)}</p><p class="mf-box">${h.t(d.reviewText)}</p></li>
</ol></div>`;
}
