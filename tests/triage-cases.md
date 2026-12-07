# Triage cases for "Take a bearing"

Every combination of the three answers and the client checkbox: 4 × 4 × 4 × 2 = 128 cases.
`node tests/run-triage-tests.cjs` (run from the folder that holds `index.html`) reads this table and checks `assets/triage.js` against every row.

The expected results come from the rules in the site plan:

- Q1 (Māori data trigger) is required. Involved or Unclear is enough on its own: it fixes Full and holds sign-off.
- Otherwise Q3 (Full triggers) must be answered, and Q2 (Standard triggers) too unless Q3 is Yes or Unsure.
- Yes or Unsure on Q2 gives Standard; Yes or Unsure on Q3 gives Full; neither gives Quick.
- The client checkbox raises the tier one step, but never above Full. When it cannot raise (already Full, or held), the card says so ("Client could not raise" = yes).
- "Unsure raised the tier" is yes only when the result would have been lower with every Unsure read as No.

Key: "—" means not answered (in the answer columns) or not applicable (in the result columns). "Bearing = none" means no bearing is shown yet; "Still to answer" lists the questions the form asks for (Q1 Māori data trigger, Q2 Standard triggers, Q3 Full triggers).

| # | Q1 Māori data trigger | Q2 Standard triggers | Q3 Full triggers | Client asks higher | Bearing | Sign-off held | Unsure raised the tier | Client raised the tier | Client could not raise | Still to answer |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | — | — | — | no | none | — | — | — | — | Q1 Q2 Q3 |
| 2 | — | — | — | yes | none | — | — | — | — | Q1 Q2 Q3 |
| 3 | — | — | Yes | no | none | — | — | — | — | Q1 |
| 4 | — | — | Yes | yes | none | — | — | — | — | Q1 |
| 5 | — | — | No | no | none | — | — | — | — | Q1 Q2 |
| 6 | — | — | No | yes | none | — | — | — | — | Q1 Q2 |
| 7 | — | — | Unsure | no | none | — | — | — | — | Q1 |
| 8 | — | — | Unsure | yes | none | — | — | — | — | Q1 |
| 9 | — | Yes | — | no | none | — | — | — | — | Q1 Q3 |
| 10 | — | Yes | — | yes | none | — | — | — | — | Q1 Q3 |
| 11 | — | Yes | Yes | no | none | — | — | — | — | Q1 |
| 12 | — | Yes | Yes | yes | none | — | — | — | — | Q1 |
| 13 | — | Yes | No | no | none | — | — | — | — | Q1 |
| 14 | — | Yes | No | yes | none | — | — | — | — | Q1 |
| 15 | — | Yes | Unsure | no | none | — | — | — | — | Q1 |
| 16 | — | Yes | Unsure | yes | none | — | — | — | — | Q1 |
| 17 | — | No | — | no | none | — | — | — | — | Q1 Q3 |
| 18 | — | No | — | yes | none | — | — | — | — | Q1 Q3 |
| 19 | — | No | Yes | no | none | — | — | — | — | Q1 |
| 20 | — | No | Yes | yes | none | — | — | — | — | Q1 |
| 21 | — | No | No | no | none | — | — | — | — | Q1 |
| 22 | — | No | No | yes | none | — | — | — | — | Q1 |
| 23 | — | No | Unsure | no | none | — | — | — | — | Q1 |
| 24 | — | No | Unsure | yes | none | — | — | — | — | Q1 |
| 25 | — | Unsure | — | no | none | — | — | — | — | Q1 Q3 |
| 26 | — | Unsure | — | yes | none | — | — | — | — | Q1 Q3 |
| 27 | — | Unsure | Yes | no | none | — | — | — | — | Q1 |
| 28 | — | Unsure | Yes | yes | none | — | — | — | — | Q1 |
| 29 | — | Unsure | No | no | none | — | — | — | — | Q1 |
| 30 | — | Unsure | No | yes | none | — | — | — | — | Q1 |
| 31 | — | Unsure | Unsure | no | none | — | — | — | — | Q1 |
| 32 | — | Unsure | Unsure | yes | none | — | — | — | — | Q1 |
| 33 | Involved | — | — | no | Full | yes | no | no | no | — |
| 34 | Involved | — | — | yes | Full | yes | no | no | yes | — |
| 35 | Involved | — | Yes | no | Full | yes | no | no | no | — |
| 36 | Involved | — | Yes | yes | Full | yes | no | no | yes | — |
| 37 | Involved | — | No | no | Full | yes | no | no | no | — |
| 38 | Involved | — | No | yes | Full | yes | no | no | yes | — |
| 39 | Involved | — | Unsure | no | Full | yes | no | no | no | — |
| 40 | Involved | — | Unsure | yes | Full | yes | no | no | yes | — |
| 41 | Involved | Yes | — | no | Full | yes | no | no | no | — |
| 42 | Involved | Yes | — | yes | Full | yes | no | no | yes | — |
| 43 | Involved | Yes | Yes | no | Full | yes | no | no | no | — |
| 44 | Involved | Yes | Yes | yes | Full | yes | no | no | yes | — |
| 45 | Involved | Yes | No | no | Full | yes | no | no | no | — |
| 46 | Involved | Yes | No | yes | Full | yes | no | no | yes | — |
| 47 | Involved | Yes | Unsure | no | Full | yes | no | no | no | — |
| 48 | Involved | Yes | Unsure | yes | Full | yes | no | no | yes | — |
| 49 | Involved | No | — | no | Full | yes | no | no | no | — |
| 50 | Involved | No | — | yes | Full | yes | no | no | yes | — |
| 51 | Involved | No | Yes | no | Full | yes | no | no | no | — |
| 52 | Involved | No | Yes | yes | Full | yes | no | no | yes | — |
| 53 | Involved | No | No | no | Full | yes | no | no | no | — |
| 54 | Involved | No | No | yes | Full | yes | no | no | yes | — |
| 55 | Involved | No | Unsure | no | Full | yes | no | no | no | — |
| 56 | Involved | No | Unsure | yes | Full | yes | no | no | yes | — |
| 57 | Involved | Unsure | — | no | Full | yes | no | no | no | — |
| 58 | Involved | Unsure | — | yes | Full | yes | no | no | yes | — |
| 59 | Involved | Unsure | Yes | no | Full | yes | no | no | no | — |
| 60 | Involved | Unsure | Yes | yes | Full | yes | no | no | yes | — |
| 61 | Involved | Unsure | No | no | Full | yes | no | no | no | — |
| 62 | Involved | Unsure | No | yes | Full | yes | no | no | yes | — |
| 63 | Involved | Unsure | Unsure | no | Full | yes | no | no | no | — |
| 64 | Involved | Unsure | Unsure | yes | Full | yes | no | no | yes | — |
| 65 | Not involved | — | — | no | none | — | — | — | — | Q2 Q3 |
| 66 | Not involved | — | — | yes | none | — | — | — | — | Q2 Q3 |
| 67 | Not involved | — | Yes | no | Full | no | no | no | no | — |
| 68 | Not involved | — | Yes | yes | Full | no | no | no | yes | — |
| 69 | Not involved | — | No | no | none | — | — | — | — | Q2 |
| 70 | Not involved | — | No | yes | none | — | — | — | — | Q2 |
| 71 | Not involved | — | Unsure | no | Full | no | yes | no | no | — |
| 72 | Not involved | — | Unsure | yes | Full | no | yes | no | yes | — |
| 73 | Not involved | Yes | — | no | none | — | — | — | — | Q3 |
| 74 | Not involved | Yes | — | yes | none | — | — | — | — | Q3 |
| 75 | Not involved | Yes | Yes | no | Full | no | no | no | no | — |
| 76 | Not involved | Yes | Yes | yes | Full | no | no | no | yes | — |
| 77 | Not involved | Yes | No | no | Standard | no | no | no | no | — |
| 78 | Not involved | Yes | No | yes | Full | no | no | yes | no | — |
| 79 | Not involved | Yes | Unsure | no | Full | no | yes | no | no | — |
| 80 | Not involved | Yes | Unsure | yes | Full | no | no | no | yes | — |
| 81 | Not involved | No | — | no | none | — | — | — | — | Q3 |
| 82 | Not involved | No | — | yes | none | — | — | — | — | Q3 |
| 83 | Not involved | No | Yes | no | Full | no | no | no | no | — |
| 84 | Not involved | No | Yes | yes | Full | no | no | no | yes | — |
| 85 | Not involved | No | No | no | Quick | no | no | no | no | — |
| 86 | Not involved | No | No | yes | Standard | no | no | yes | no | — |
| 87 | Not involved | No | Unsure | no | Full | no | yes | no | no | — |
| 88 | Not involved | No | Unsure | yes | Full | no | yes | no | yes | — |
| 89 | Not involved | Unsure | — | no | none | — | — | — | — | Q3 |
| 90 | Not involved | Unsure | — | yes | none | — | — | — | — | Q3 |
| 91 | Not involved | Unsure | Yes | no | Full | no | no | no | no | — |
| 92 | Not involved | Unsure | Yes | yes | Full | no | no | no | yes | — |
| 93 | Not involved | Unsure | No | no | Standard | no | yes | no | no | — |
| 94 | Not involved | Unsure | No | yes | Full | no | yes | yes | no | — |
| 95 | Not involved | Unsure | Unsure | no | Full | no | yes | no | no | — |
| 96 | Not involved | Unsure | Unsure | yes | Full | no | yes | no | yes | — |
| 97 | Unclear | — | — | no | Full | yes | no | no | no | — |
| 98 | Unclear | — | — | yes | Full | yes | no | no | yes | — |
| 99 | Unclear | — | Yes | no | Full | yes | no | no | no | — |
| 100 | Unclear | — | Yes | yes | Full | yes | no | no | yes | — |
| 101 | Unclear | — | No | no | Full | yes | no | no | no | — |
| 102 | Unclear | — | No | yes | Full | yes | no | no | yes | — |
| 103 | Unclear | — | Unsure | no | Full | yes | no | no | no | — |
| 104 | Unclear | — | Unsure | yes | Full | yes | no | no | yes | — |
| 105 | Unclear | Yes | — | no | Full | yes | no | no | no | — |
| 106 | Unclear | Yes | — | yes | Full | yes | no | no | yes | — |
| 107 | Unclear | Yes | Yes | no | Full | yes | no | no | no | — |
| 108 | Unclear | Yes | Yes | yes | Full | yes | no | no | yes | — |
| 109 | Unclear | Yes | No | no | Full | yes | no | no | no | — |
| 110 | Unclear | Yes | No | yes | Full | yes | no | no | yes | — |
| 111 | Unclear | Yes | Unsure | no | Full | yes | no | no | no | — |
| 112 | Unclear | Yes | Unsure | yes | Full | yes | no | no | yes | — |
| 113 | Unclear | No | — | no | Full | yes | no | no | no | — |
| 114 | Unclear | No | — | yes | Full | yes | no | no | yes | — |
| 115 | Unclear | No | Yes | no | Full | yes | no | no | no | — |
| 116 | Unclear | No | Yes | yes | Full | yes | no | no | yes | — |
| 117 | Unclear | No | No | no | Full | yes | no | no | no | — |
| 118 | Unclear | No | No | yes | Full | yes | no | no | yes | — |
| 119 | Unclear | No | Unsure | no | Full | yes | no | no | no | — |
| 120 | Unclear | No | Unsure | yes | Full | yes | no | no | yes | — |
| 121 | Unclear | Unsure | — | no | Full | yes | no | no | no | — |
| 122 | Unclear | Unsure | — | yes | Full | yes | no | no | yes | — |
| 123 | Unclear | Unsure | Yes | no | Full | yes | no | no | no | — |
| 124 | Unclear | Unsure | Yes | yes | Full | yes | no | no | yes | — |
| 125 | Unclear | Unsure | No | no | Full | yes | no | no | no | — |
| 126 | Unclear | Unsure | No | yes | Full | yes | no | no | yes | — |
| 127 | Unclear | Unsure | Unsure | no | Full | yes | no | no | no | — |
| 128 | Unclear | Unsure | Unsure | yes | Full | yes | no | no | yes | — |

## Rows that check the plan's fixes

- Q1 is required (fix 1): rows 1–32 (Q1 not answered) never give a bearing. Row 21 (Q2 No, Q3 No) gives none and asks for Q1.
- Involved or Unclear is enough on its own (fix 1): row 33 (Involved, Q2 and Q3 unanswered) and row 97 (Unclear, unanswered) give Full with sign-off held.
- Unsure is credited only when it changed the result (fix 2): row 91 (Not involved, Q2 Unsure, Q3 Yes) gives Full with "Unsure raised" = no, because Q3 Yes already gives Full. Row 93 (Q2 Unsure, Q3 No) gives Standard with "Unsure raised" = yes.
- The client box cannot raise above Full, and the card says so: row 76 (Q2 Yes, Q3 Yes, client) and row 96 (Q2 Unsure, Q3 Unsure, client) give Full with "Client could not raise" = yes; held rows with the client box ticked (for example row 34) also say so.
- Presets (fix 3) fill Q2 and Q3 only and keep any Q1 answer; that is checked in the browser, not in this table (see QA.md).
