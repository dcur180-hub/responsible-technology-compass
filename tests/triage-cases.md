# Triage cases for "Take a bearing"

Every combination of the three answers and the client's request: 4 × 4 × 4 × 3 = 192 cases.
`node tests/run-triage-tests.cjs` (run from the folder that holds `index.html`) reads this table and checks `assets/triage.js` against every row.

The expected results come from the rules in the site plan, with the tier rule agreed with the playbook prototype on 8 December 2026:

- Q1 (Māori data trigger) is required. Involved or Unclear is enough on its own: it fixes Full and holds sign-off.
- Otherwise Q3 (Full triggers) must be answered, and Q2 (Standard triggers) too unless Q3 is Yes or Unsure.
- Yes or Unsure on Q2 gives Standard; Yes or Unsure on Q3 gives Full; neither gives Quick.
- The triggers set the minimum tier. The client can ask for a higher one: at least Standard, or Full. The tier is the higher of the two. When the request is at or below the tier the triggers set (or sign-off is held), it changes nothing and the card says so ("Client could not raise" = yes).
- "Unsure raised the tier" is yes only when the result would have been lower with every Unsure read as No.

Key: "—" means not answered (in the answer columns) or not applicable (in the result columns). "Bearing = none" means no bearing is shown yet; "Still to answer" lists the questions the form asks for (Q1 Māori data trigger, Q2 Standard triggers, Q3 Full triggers).

| # | Q1 Māori data trigger | Q2 Standard triggers | Q3 Full triggers | Client asks for | Bearing | Sign-off held | Unsure raised the tier | Client raised the tier | Client could not raise | Still to answer |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | — | — | — | No | none | — | — | — | — | Q1 Q2 Q3 |
| 2 | — | — | — | At least Standard | none | — | — | — | — | Q1 Q2 Q3 |
| 3 | — | — | — | Full | none | — | — | — | — | Q1 Q2 Q3 |
| 4 | — | — | Yes | No | none | — | — | — | — | Q1 |
| 5 | — | — | Yes | At least Standard | none | — | — | — | — | Q1 |
| 6 | — | — | Yes | Full | none | — | — | — | — | Q1 |
| 7 | — | — | No | No | none | — | — | — | — | Q1 Q2 |
| 8 | — | — | No | At least Standard | none | — | — | — | — | Q1 Q2 |
| 9 | — | — | No | Full | none | — | — | — | — | Q1 Q2 |
| 10 | — | — | Unsure | No | none | — | — | — | — | Q1 |
| 11 | — | — | Unsure | At least Standard | none | — | — | — | — | Q1 |
| 12 | — | — | Unsure | Full | none | — | — | — | — | Q1 |
| 13 | — | Yes | — | No | none | — | — | — | — | Q1 Q3 |
| 14 | — | Yes | — | At least Standard | none | — | — | — | — | Q1 Q3 |
| 15 | — | Yes | — | Full | none | — | — | — | — | Q1 Q3 |
| 16 | — | Yes | Yes | No | none | — | — | — | — | Q1 |
| 17 | — | Yes | Yes | At least Standard | none | — | — | — | — | Q1 |
| 18 | — | Yes | Yes | Full | none | — | — | — | — | Q1 |
| 19 | — | Yes | No | No | none | — | — | — | — | Q1 |
| 20 | — | Yes | No | At least Standard | none | — | — | — | — | Q1 |
| 21 | — | Yes | No | Full | none | — | — | — | — | Q1 |
| 22 | — | Yes | Unsure | No | none | — | — | — | — | Q1 |
| 23 | — | Yes | Unsure | At least Standard | none | — | — | — | — | Q1 |
| 24 | — | Yes | Unsure | Full | none | — | — | — | — | Q1 |
| 25 | — | No | — | No | none | — | — | — | — | Q1 Q3 |
| 26 | — | No | — | At least Standard | none | — | — | — | — | Q1 Q3 |
| 27 | — | No | — | Full | none | — | — | — | — | Q1 Q3 |
| 28 | — | No | Yes | No | none | — | — | — | — | Q1 |
| 29 | — | No | Yes | At least Standard | none | — | — | — | — | Q1 |
| 30 | — | No | Yes | Full | none | — | — | — | — | Q1 |
| 31 | — | No | No | No | none | — | — | — | — | Q1 |
| 32 | — | No | No | At least Standard | none | — | — | — | — | Q1 |
| 33 | — | No | No | Full | none | — | — | — | — | Q1 |
| 34 | — | No | Unsure | No | none | — | — | — | — | Q1 |
| 35 | — | No | Unsure | At least Standard | none | — | — | — | — | Q1 |
| 36 | — | No | Unsure | Full | none | — | — | — | — | Q1 |
| 37 | — | Unsure | — | No | none | — | — | — | — | Q1 Q3 |
| 38 | — | Unsure | — | At least Standard | none | — | — | — | — | Q1 Q3 |
| 39 | — | Unsure | — | Full | none | — | — | — | — | Q1 Q3 |
| 40 | — | Unsure | Yes | No | none | — | — | — | — | Q1 |
| 41 | — | Unsure | Yes | At least Standard | none | — | — | — | — | Q1 |
| 42 | — | Unsure | Yes | Full | none | — | — | — | — | Q1 |
| 43 | — | Unsure | No | No | none | — | — | — | — | Q1 |
| 44 | — | Unsure | No | At least Standard | none | — | — | — | — | Q1 |
| 45 | — | Unsure | No | Full | none | — | — | — | — | Q1 |
| 46 | — | Unsure | Unsure | No | none | — | — | — | — | Q1 |
| 47 | — | Unsure | Unsure | At least Standard | none | — | — | — | — | Q1 |
| 48 | — | Unsure | Unsure | Full | none | — | — | — | — | Q1 |
| 49 | Involved | — | — | No | Full | yes | no | no | no | — |
| 50 | Involved | — | — | At least Standard | Full | yes | no | no | yes | — |
| 51 | Involved | — | — | Full | Full | yes | no | no | yes | — |
| 52 | Involved | — | Yes | No | Full | yes | no | no | no | — |
| 53 | Involved | — | Yes | At least Standard | Full | yes | no | no | yes | — |
| 54 | Involved | — | Yes | Full | Full | yes | no | no | yes | — |
| 55 | Involved | — | No | No | Full | yes | no | no | no | — |
| 56 | Involved | — | No | At least Standard | Full | yes | no | no | yes | — |
| 57 | Involved | — | No | Full | Full | yes | no | no | yes | — |
| 58 | Involved | — | Unsure | No | Full | yes | no | no | no | — |
| 59 | Involved | — | Unsure | At least Standard | Full | yes | no | no | yes | — |
| 60 | Involved | — | Unsure | Full | Full | yes | no | no | yes | — |
| 61 | Involved | Yes | — | No | Full | yes | no | no | no | — |
| 62 | Involved | Yes | — | At least Standard | Full | yes | no | no | yes | — |
| 63 | Involved | Yes | — | Full | Full | yes | no | no | yes | — |
| 64 | Involved | Yes | Yes | No | Full | yes | no | no | no | — |
| 65 | Involved | Yes | Yes | At least Standard | Full | yes | no | no | yes | — |
| 66 | Involved | Yes | Yes | Full | Full | yes | no | no | yes | — |
| 67 | Involved | Yes | No | No | Full | yes | no | no | no | — |
| 68 | Involved | Yes | No | At least Standard | Full | yes | no | no | yes | — |
| 69 | Involved | Yes | No | Full | Full | yes | no | no | yes | — |
| 70 | Involved | Yes | Unsure | No | Full | yes | no | no | no | — |
| 71 | Involved | Yes | Unsure | At least Standard | Full | yes | no | no | yes | — |
| 72 | Involved | Yes | Unsure | Full | Full | yes | no | no | yes | — |
| 73 | Involved | No | — | No | Full | yes | no | no | no | — |
| 74 | Involved | No | — | At least Standard | Full | yes | no | no | yes | — |
| 75 | Involved | No | — | Full | Full | yes | no | no | yes | — |
| 76 | Involved | No | Yes | No | Full | yes | no | no | no | — |
| 77 | Involved | No | Yes | At least Standard | Full | yes | no | no | yes | — |
| 78 | Involved | No | Yes | Full | Full | yes | no | no | yes | — |
| 79 | Involved | No | No | No | Full | yes | no | no | no | — |
| 80 | Involved | No | No | At least Standard | Full | yes | no | no | yes | — |
| 81 | Involved | No | No | Full | Full | yes | no | no | yes | — |
| 82 | Involved | No | Unsure | No | Full | yes | no | no | no | — |
| 83 | Involved | No | Unsure | At least Standard | Full | yes | no | no | yes | — |
| 84 | Involved | No | Unsure | Full | Full | yes | no | no | yes | — |
| 85 | Involved | Unsure | — | No | Full | yes | no | no | no | — |
| 86 | Involved | Unsure | — | At least Standard | Full | yes | no | no | yes | — |
| 87 | Involved | Unsure | — | Full | Full | yes | no | no | yes | — |
| 88 | Involved | Unsure | Yes | No | Full | yes | no | no | no | — |
| 89 | Involved | Unsure | Yes | At least Standard | Full | yes | no | no | yes | — |
| 90 | Involved | Unsure | Yes | Full | Full | yes | no | no | yes | — |
| 91 | Involved | Unsure | No | No | Full | yes | no | no | no | — |
| 92 | Involved | Unsure | No | At least Standard | Full | yes | no | no | yes | — |
| 93 | Involved | Unsure | No | Full | Full | yes | no | no | yes | — |
| 94 | Involved | Unsure | Unsure | No | Full | yes | no | no | no | — |
| 95 | Involved | Unsure | Unsure | At least Standard | Full | yes | no | no | yes | — |
| 96 | Involved | Unsure | Unsure | Full | Full | yes | no | no | yes | — |
| 97 | Not involved | — | — | No | none | — | — | — | — | Q2 Q3 |
| 98 | Not involved | — | — | At least Standard | none | — | — | — | — | Q2 Q3 |
| 99 | Not involved | — | — | Full | none | — | — | — | — | Q2 Q3 |
| 100 | Not involved | — | Yes | No | Full | no | no | no | no | — |
| 101 | Not involved | — | Yes | At least Standard | Full | no | no | no | yes | — |
| 102 | Not involved | — | Yes | Full | Full | no | no | no | yes | — |
| 103 | Not involved | — | No | No | none | — | — | — | — | Q2 |
| 104 | Not involved | — | No | At least Standard | none | — | — | — | — | Q2 |
| 105 | Not involved | — | No | Full | none | — | — | — | — | Q2 |
| 106 | Not involved | — | Unsure | No | Full | no | yes | no | no | — |
| 107 | Not involved | — | Unsure | At least Standard | Full | no | yes | no | yes | — |
| 108 | Not involved | — | Unsure | Full | Full | no | no | no | yes | — |
| 109 | Not involved | Yes | — | No | none | — | — | — | — | Q3 |
| 110 | Not involved | Yes | — | At least Standard | none | — | — | — | — | Q3 |
| 111 | Not involved | Yes | — | Full | none | — | — | — | — | Q3 |
| 112 | Not involved | Yes | Yes | No | Full | no | no | no | no | — |
| 113 | Not involved | Yes | Yes | At least Standard | Full | no | no | no | yes | — |
| 114 | Not involved | Yes | Yes | Full | Full | no | no | no | yes | — |
| 115 | Not involved | Yes | No | No | Standard | no | no | no | no | — |
| 116 | Not involved | Yes | No | At least Standard | Standard | no | no | no | yes | — |
| 117 | Not involved | Yes | No | Full | Full | no | no | yes | no | — |
| 118 | Not involved | Yes | Unsure | No | Full | no | yes | no | no | — |
| 119 | Not involved | Yes | Unsure | At least Standard | Full | no | yes | no | yes | — |
| 120 | Not involved | Yes | Unsure | Full | Full | no | no | no | yes | — |
| 121 | Not involved | No | — | No | none | — | — | — | — | Q3 |
| 122 | Not involved | No | — | At least Standard | none | — | — | — | — | Q3 |
| 123 | Not involved | No | — | Full | none | — | — | — | — | Q3 |
| 124 | Not involved | No | Yes | No | Full | no | no | no | no | — |
| 125 | Not involved | No | Yes | At least Standard | Full | no | no | no | yes | — |
| 126 | Not involved | No | Yes | Full | Full | no | no | no | yes | — |
| 127 | Not involved | No | No | No | Quick | no | no | no | no | — |
| 128 | Not involved | No | No | At least Standard | Standard | no | no | yes | no | — |
| 129 | Not involved | No | No | Full | Full | no | no | yes | no | — |
| 130 | Not involved | No | Unsure | No | Full | no | yes | no | no | — |
| 131 | Not involved | No | Unsure | At least Standard | Full | no | yes | no | yes | — |
| 132 | Not involved | No | Unsure | Full | Full | no | no | no | yes | — |
| 133 | Not involved | Unsure | — | No | none | — | — | — | — | Q3 |
| 134 | Not involved | Unsure | — | At least Standard | none | — | — | — | — | Q3 |
| 135 | Not involved | Unsure | — | Full | none | — | — | — | — | Q3 |
| 136 | Not involved | Unsure | Yes | No | Full | no | no | no | no | — |
| 137 | Not involved | Unsure | Yes | At least Standard | Full | no | no | no | yes | — |
| 138 | Not involved | Unsure | Yes | Full | Full | no | no | no | yes | — |
| 139 | Not involved | Unsure | No | No | Standard | no | yes | no | no | — |
| 140 | Not involved | Unsure | No | At least Standard | Standard | no | no | no | yes | — |
| 141 | Not involved | Unsure | No | Full | Full | no | no | yes | no | — |
| 142 | Not involved | Unsure | Unsure | No | Full | no | yes | no | no | — |
| 143 | Not involved | Unsure | Unsure | At least Standard | Full | no | yes | no | yes | — |
| 144 | Not involved | Unsure | Unsure | Full | Full | no | no | no | yes | — |
| 145 | Unclear | — | — | No | Full | yes | no | no | no | — |
| 146 | Unclear | — | — | At least Standard | Full | yes | no | no | yes | — |
| 147 | Unclear | — | — | Full | Full | yes | no | no | yes | — |
| 148 | Unclear | — | Yes | No | Full | yes | no | no | no | — |
| 149 | Unclear | — | Yes | At least Standard | Full | yes | no | no | yes | — |
| 150 | Unclear | — | Yes | Full | Full | yes | no | no | yes | — |
| 151 | Unclear | — | No | No | Full | yes | no | no | no | — |
| 152 | Unclear | — | No | At least Standard | Full | yes | no | no | yes | — |
| 153 | Unclear | — | No | Full | Full | yes | no | no | yes | — |
| 154 | Unclear | — | Unsure | No | Full | yes | no | no | no | — |
| 155 | Unclear | — | Unsure | At least Standard | Full | yes | no | no | yes | — |
| 156 | Unclear | — | Unsure | Full | Full | yes | no | no | yes | — |
| 157 | Unclear | Yes | — | No | Full | yes | no | no | no | — |
| 158 | Unclear | Yes | — | At least Standard | Full | yes | no | no | yes | — |
| 159 | Unclear | Yes | — | Full | Full | yes | no | no | yes | — |
| 160 | Unclear | Yes | Yes | No | Full | yes | no | no | no | — |
| 161 | Unclear | Yes | Yes | At least Standard | Full | yes | no | no | yes | — |
| 162 | Unclear | Yes | Yes | Full | Full | yes | no | no | yes | — |
| 163 | Unclear | Yes | No | No | Full | yes | no | no | no | — |
| 164 | Unclear | Yes | No | At least Standard | Full | yes | no | no | yes | — |
| 165 | Unclear | Yes | No | Full | Full | yes | no | no | yes | — |
| 166 | Unclear | Yes | Unsure | No | Full | yes | no | no | no | — |
| 167 | Unclear | Yes | Unsure | At least Standard | Full | yes | no | no | yes | — |
| 168 | Unclear | Yes | Unsure | Full | Full | yes | no | no | yes | — |
| 169 | Unclear | No | — | No | Full | yes | no | no | no | — |
| 170 | Unclear | No | — | At least Standard | Full | yes | no | no | yes | — |
| 171 | Unclear | No | — | Full | Full | yes | no | no | yes | — |
| 172 | Unclear | No | Yes | No | Full | yes | no | no | no | — |
| 173 | Unclear | No | Yes | At least Standard | Full | yes | no | no | yes | — |
| 174 | Unclear | No | Yes | Full | Full | yes | no | no | yes | — |
| 175 | Unclear | No | No | No | Full | yes | no | no | no | — |
| 176 | Unclear | No | No | At least Standard | Full | yes | no | no | yes | — |
| 177 | Unclear | No | No | Full | Full | yes | no | no | yes | — |
| 178 | Unclear | No | Unsure | No | Full | yes | no | no | no | — |
| 179 | Unclear | No | Unsure | At least Standard | Full | yes | no | no | yes | — |
| 180 | Unclear | No | Unsure | Full | Full | yes | no | no | yes | — |
| 181 | Unclear | Unsure | — | No | Full | yes | no | no | no | — |
| 182 | Unclear | Unsure | — | At least Standard | Full | yes | no | no | yes | — |
| 183 | Unclear | Unsure | — | Full | Full | yes | no | no | yes | — |
| 184 | Unclear | Unsure | Yes | No | Full | yes | no | no | no | — |
| 185 | Unclear | Unsure | Yes | At least Standard | Full | yes | no | no | yes | — |
| 186 | Unclear | Unsure | Yes | Full | Full | yes | no | no | yes | — |
| 187 | Unclear | Unsure | No | No | Full | yes | no | no | no | — |
| 188 | Unclear | Unsure | No | At least Standard | Full | yes | no | no | yes | — |
| 189 | Unclear | Unsure | No | Full | Full | yes | no | no | yes | — |
| 190 | Unclear | Unsure | Unsure | No | Full | yes | no | no | no | — |
| 191 | Unclear | Unsure | Unsure | At least Standard | Full | yes | no | no | yes | — |
| 192 | Unclear | Unsure | Unsure | Full | Full | yes | no | no | yes | — |

## Rows that check the plan's fixes

- Q1 is required (fix 1): rows 1–48 (Q1 not answered) never give a bearing. Row 31 (Q2 No, Q3 No) gives none and asks for Q1.
- Involved or Unclear is enough on its own (fix 1): row 49 (Involved, Q2 and Q3 unanswered) and row 145 (Unclear, unanswered) give Full with sign-off held.
- Unsure is credited only when it changed the result (fix 2): row 136 (Not involved, Q2 Unsure, Q3 Yes) gives Full with "Unsure raised" = no, because Q3 Yes already gives Full. Row 139 (Q2 Unsure, Q3 No) gives Standard with "Unsure raised" = yes.
- The client's request sets a floor, not a step (8 December 2026): row 128 (no triggers, at least Standard) gives Standard and row 129 (no triggers, Full) goes straight to Full, both with "Client raised" = yes. A request the triggers already meet changes nothing and the card says so: row 116 (Q2 Yes, at least Standard) and row 114 (Q2 Yes, Q3 Yes, Full) give "Client could not raise" = yes; held rows with a request (for example row 51) also say so.
- Presets (fix 3) fill Q2 and Q3 only, keep any Q1 answer and reset the client's request to No; that is checked in the browser, not in this table (see QA.md).
