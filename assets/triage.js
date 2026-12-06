/* Triage logic for "Take a bearing". No DOM here, so the node test can load it too.
   Answers: maori = 'involved' | 'not' | 'unclear' | null
            std, full = 'yes' | 'no' | 'unsure' | null
            client = true | false */
(function (root) {
  'use strict';

  var TIERS = ['quick', 'standard', 'full'];

  function raises(answer) { return answer === 'yes' || answer === 'unsure'; }

  // Tier level from the two trigger questions only (1 Quick, 2 Standard, 3 Full).
  function triggerLevel(std, full) {
    if (raises(full)) return 3;
    if (raises(std)) return 2;
    return 1;
  }

  // Questions that still need an answer before a bearing can be taken.
  function missing(a) {
    var held = a.maori === 'involved' || a.maori === 'unclear';
    var out = [];
    if (!a.maori) out.push('maori');
    if (!held) {
      if (!a.std && !raises(a.full)) out.push('std');
      if (!a.full) out.push('full');
    }
    return out;
  }

  function finalLevel(a) {
    var held = a.maori === 'involved' || a.maori === 'unclear';
    if (held) return 3;
    var level = triggerLevel(a.std, a.full);
    if (a.client && level < 3) level += 1;
    return level;
  }

  function noUnsure(x) { return x === 'unsure' ? 'no' : x; }

  function bearing(a) {
    a = {
      maori: a.maori || null,
      std: a.std || null,
      full: a.full || null,
      client: !!a.client
    };
    var gaps = missing(a);
    if (gaps.length) return { ready: false, missing: gaps };

    var held = a.maori === 'involved' || a.maori === 'unclear';
    var base = triggerLevel(a.std, a.full);
    var level = finalLevel(a);
    // Unsure "raised the tier" only if the result would have been lower with Unsure read as No.
    var withoutUnsure = finalLevel({ maori: a.maori, std: noUnsure(a.std), full: noUnsure(a.full), client: a.client });
    var raisedByUnsure = !held && level > withoutUnsure;
    var raisedByClient = a.client && !held && base < 3;
    var clientCannot = a.client && !raisedByClient;

    return {
      ready: true,
      missing: [],
      level: level,
      tier: TIERS[level - 1],
      baseTier: TIERS[base - 1],
      held: held,
      maori: a.maori,
      fullAnyway: held && base === 3,
      raisedByUnsure: raisedByUnsure,
      raisedByClient: raisedByClient,
      clientCannot: clientCannot
    };
  }

  var api = { bearing: bearing, missing: missing, TIERS: TIERS };
  root.CompassTriage = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
