# QA record

Checked on 6 December 2026 against the local build, served at http://localhost:8791/site/. Chrome was used, on screen and headless for print. Each item is **pass**, **fail** or **not checked**; a not-checked item is not a pass. "Auto" means checked by script; "manual" means checked by hand in the browser.

## Automated

| Check | Result | Notes |
|---|---|---|
| Triage logic: `node tests/run-triage-tests.cjs` | pass | 192 of 192 cases: every combination of the three answers (including Unsure and unanswered) with each client request (No, At least Standard, Full). The expected results come from an independent oracle. A mutation test that put back the old Unsure bug failed 3 cases of the earlier 128-case table; on 8 Dec, putting back the old one-step client rule failed 8 of the 192. |
| Static checks: `node tests/check-site.mjs` | pass | 10 pages and 16 report figures. Covers `lang`, te reo in `lang="mi"`, one h1 and one main, heading order, labels, table captions, links and anchors, the external URL allow-list, CSP, no inline styles or scripts, sources lines, figure numbers and sources, the print running head against the draft line, links from the Te Tiriti status chip, and forbidden strings. A negative test showed it catches each class of problem. |
| Weight (gzip) | pass | Home page plus all CSS and JS, including the generated `assets/data.js`: 28 KB (29,090 bytes at gzip level 9, measured 7 December 2026). report.html alone: 24 KB. No font files and no images except SVG. |
| Copy greps: "...", "--", "Submit", "Learn more", straight quotes, "here" links | pass | None found in page text. |
| Colour contrast of text tokens | pass | Computed: body 14.6:1, muted 7.7:1, links 6.6:1 (5.7:1 on the selected tint), green 4.8:1, red 7.3:1, ink on the yellow chip 9.5:1 (no page uses that chip now), control borders 5.2:1. Teal-500 (4.1:1) and grey-200 are used only for rules and borders, never for text. |

## WCAG 2.2 AA checks

| # | Check | Result | Notes |
|---|---|---|---|
| 1 | `lang="en-NZ"`; te reo in `lang="mi"` | pass | Auto. Pronunciation still needs a screen-reader user: not checked. |
| 2 | Skip link first and working | pass | Auto: the first focusable element on every page. Manual: Enter lands in main. |
| 3 | Landmarks | pass | Auto: one header, one main, one footer; both navs labelled. |
| 4 | One h1, no skipped levels | pass | Auto. |
| 5 | Every control named | pass | Auto. |
| 6 | Keyboard only | pass | Manual. Bearing tool: empty submit, errors, arrow keys, take, preset, client request, copy, Start again. Wheel tier views and walk-through. Vendor questions: answer, tally, task rows, follow-ups. Decision record: type, Clear, Undo. No traps found. Not every link on every page was walked. |
| 7 | Focus visible and not obscured | pass | Manual. The header is not sticky. In the vendor questions, the sticky tally never covered the focused control going backwards; scroll margin was then added so the question text also stays clear of it. |
| 8 | Target size ≥24px | pass | Auto, all 10 pages at 375 px: no control under 24 px. Answer rows are 44 px. |
| 9 | Contrast, all states | pass for tokens; hover, focus and selected states **not checked** with DevTools | See the computed ratios above. |
| 10 | Colour not the only signal (achromatopsia) | not checked | Every status has a word as well as a colour, but no emulation run was done. |
| 11 | Reflow at 320 px | pass | Auto: no horizontal scroll on any page at 320, 375 or 1280. |
| 12 | Zoom 200% and 400% | not checked | |
| 13 | Text spacing | pass | Auto, injected with a constructable stylesheet at 320 and 375 on all pages, with no overflow or clipping. The sources page h1 overflowed by 8 px first; fixed with `overflow-wrap`. |
| 14 | Tables stack with roles | pass | Stacked below 700 px with explicit table, row and cell roles and data labels; checked visually at 375. |
| 15 | SVG text alternatives | pass | Auto: the wheel and card have `role="img"` and a title, with a full table and text version next to them. |
| 16 | Live regions exist at load | pass | `role="status"` regions are in the HTML. **Whether they are announced is not checked**: this needs NVDA. |
| 17 | Errors identified and fixable | pass | Manual. Bearing tool: error text sits by each question, linked with `aria-describedby`, with `aria-invalid` on the question group, and focus moved to the first unanswered question. There is no separate error summary. |
| 18 | Reduced motion and forced colours | not checked | Rules exist in the CSS but were not emulated. |
| 19 | Consistent navigation and help | pass | The same header, nav and footer "About this report" link on every page. |
| 20 | Unique titles, meaningful link text | pass | Ten distinct titles; no "here" or "read more" links. |

## Pre-delivery checks

| # | Check | Result | Notes |
|---|---|---|---|
| 1 | Design restraint | pass | Judgement: no card grid, gradients, emoji, eyebrows or numbered circles. |
| 4 | Widths | pass at 320, 375, 768, 1280 and 1440 (no horizontal scroll on any page, rechecked after the design pass); phone landscape **not checked** | |
| 7a | JS disabled | pass | Sandboxed with no scripts: all content reads, the three forms show as plain forms, JS-only controls stay hidden, and the noscript note shows. Enter in a field submits nothing and the address does not change (private headless Edge, 7 December 2026). |
| 7b | Storage blocked | pass (no crash) | In an opaque-origin sandbox where localStorage throws, there were no uncaught errors. The "not saved" message was not seen on screen. |
| 8 | Console clean | pass | No errors on load or after using every tool. |
| 9 | No third-party requests | pass | Auto, by CSP and the checker. **Lighthouse not run**: not checked. |
| 10 | Print report.html as A4 | pass | Headless Chrome PDF: 34 A4 pages; 36 pages after the source list gained its links and a group of team documents (private headless Edge, 7 December 2026). Running head and "n of N" footer, figures and tables not split, URLs printed after external links, details expanded, no site footer repeated after the colophon. |
| 10b | Print one item (bearing, vendor answers, decision record) | not checked | Print modes exist; not tried in a real print dialog. |
| 12 | Screen-reader smoke test (NVDA) | not checked | Needs a human tester. |
| 13 | Judgement pass at 375 and 1280 | pass | Screenshots reviewed after the design pass: home, compass and playbook at 1280, home at 375, playbook at 768. Home at 1280 is saved as screenshots/home-1280.png. |
| 14 | Live deploy check | not checked | Not yet run against the live address. There, re-check the console, relative paths and a hard refresh on `#vendor-questions`. |

## Design pass (6 December 2026, second round)

What changed:

- **Grid at 1000px and wider.** Text stays at 66ch. A right-hand column holds a sticky "On this page" list that highlights the current section, plus a status note and links to the report and to print.
- **Home.**
  - The hero has a kicker, title, lede and actions, with the wheel SVG on the right.
  - The bearing tool comes next: form on the left, result on the right. The result panel is sticky while it is shorter than the form.
  - The three deliverables are shown in three columns, each with its key number.
- **Deliverable pages** open with a three-column "what this is / who uses it / how it connects" strip.
- **Type.**
  - Body text is 18px from 1000px up.
  - h1 runs from 2.25rem to 3.4rem.
  - Section spacing is larger.
- **Tables** have a tinted header row.
- **Vendor questions** have a sticky answer bar with a progress bar, and areas grouped with a heading column.
- **Footer** is dark teal, with the title, the status note, links to About this report, Take a bearing and the full report, and a Print this page button.
- **Cache-busting.** Asset URLs carry a content hash, so returning visitors never run stale scripts.

| Check after the design pass | Result | Notes |
|---|---|---|
| Both test scripts | pass | 128 of 128 triage cases; static checker clean. |
| Overflow at 320, 375, 768, 1280, 1440 | pass | All 10 pages. |
| Text spacing and target sizes at 375 and 1280 | pass | All 10 pages. |
| Bearing tool with real clicks and keys at 1280 | pass | Focus moves to the result heading. |
| Vendor tally and progress bar, task rows | pass | |
| Rail highlight while scrolling and after jumps | pass | A bug in the first version, a console error on rail pages, was found and fixed in this pass. |
| Console on load and after use | pass | |
| Report prints as A4 | pass | 34 pages; kicker and contents verified. |
| Contrast of new colours | pass | White on dark teal 9.3:1; grey-200 footer text 6.2:1; heading teal on the table tint 8.0:1. |
| Forced colours, zoom, NVDA, Lighthouse | not checked | As above. |

## Report structure pass (12 December 2026)

Checked against the local build, served at 127.0.0.1, in a private headless Edge. All 14 pages (11 site pages and the three print pages) at 1280, 1200, 1100, 1024, 768 and 375 px. Results are from measurements of the page, plus eight screenshots.

| Check | Result | Notes |
|---|---|---|
| Both test scripts | pass | 192 of 192 triage cases; static checker clean on 14 pages and 16 report figures. |
| No sideways scroll | pass | Every page at all six widths. Four pages were also checked with the menu open at 1200, 768 and 375. |
| Header | pass | At 1280 the eleven links sit on one line beside the title (header 86 px). At 1200, 1100, 1024 and 768 the Menu button sits on the title's row (68 px). At 375 the Menu button sits under the title (142 px), as before. The links show from 1260 px and cannot wrap. |
| Console and requests | pass | No console errors or warnings, and no failed or off-site requests, on any page at any width. |
| Team block | pass | Four across in two rows from 700 px; two across in four rows at 375. The photos and the initials tile are the same square size. Each photo has an empty `alt`, `width`, `height` and lazy loading. |
| Recommendations table | pass | A five-column table from 1000 px; below that each recommendation stacks with its labels. |
| Print | pass by measurement and text extraction; **not checked** by eye | `report.html` prints as 63 A4 pages, starting with a title page. No photo is printed on `report.html` or `about.html`; the team prints as a list of names and universities. An A4 page is 673 px wide in print, so every table prints stacked with labels, as it did before this pass. |
| Screen reader, zoom, forced colours, a real print dialog | not checked | |
