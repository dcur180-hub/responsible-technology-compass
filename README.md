# Responsible Technology Compass: website

The written piece for Proxima Consulting, by Future17 Team 20, as a small static website. It has no framework, no dependencies, no tracking and no third-party requests. Fonts are the ones already on the reader's device.

## What is here

| Path | What it is |
|---|---|
| `index.html` | Home: the executive summary, "Take a bearing" (the triage tool) and why a compass |
| `tiriti.html` | Māori data (renamed from Te Tiriti on 8 December 2026; the file name and anchors are unchanged so existing links still work) |
| `compass.html` | The Compass Framework: four core dimensions, six sub-dimensions and the compass card |
| `model.html` | The Visual Compass Model: the wheel, triage first, the walk-through |
| `playbook.html` | The Implementation Playbook: the track, the vendor questions, the decision record |
| `examples.html` | Three bearings (one per tier) and the Deloitte and DEWR case study |
| `sdgs.html` | SDG targets and measures |
| `next.html` | Recommendations and next steps: the seven recommendations, the pilot, who does what, questions for Proxima and the timeline (the file name is unchanged so existing links still work) |
| `about.html` | About this report: how we worked, limits of this work, the team, acknowledgements and how we used generative AI |
| `sources.html` | Sources and colophon (the acknowledgements are on `about.html`) |
| `report.html` | Everything above as one printable A4 report: a title block, eleven numbered sections (`report.sections` in `content.json`) and the sources (figures numbered 1–16) |
| `print-framework.html`, `print-poster.html`, `print-playbook.html` | Print versions of the three deliverables: the pages the PDF, Word and poster downloads are made from |
| `assets/site.css` | All styles, including print |
| `assets/triage.js` | The tier logic only (no page code), shared by the site and the tests |
| `assets/tools.js` | The bearing tool, wheel views, vendor questions and decision record |
| `assets/data.js` | Generated: the strings the tools need |
| `assets/vendor-questions.csv`, `assets/compass-card.svg`, `assets/favicon.svg` | Generated downloads and icon |
| `assets/*.pdf`, `assets/*.docx`, `assets/visual-compass-model-poster.png`, `assets/exports.json` | The deliverables' downloads (see below) and the record of what the PDFs and poster image were printed from |
| `assets/team/` | Team photos, 320 px square. Shown on `about.html` and in section 11 of the report; not printed |
| `src/content.json` | **All the words.** Edit this, not the HTML |
| `build/build.mjs` | Turns `content.json` into the pages and generated assets, including the Word documents |
| `build/docx.mjs` | Writes a print page as a Word document (no dependencies) |
| `build/export.mjs`, `build/export-hash.mjs` | Prints the PDFs and the poster image with a local Edge or Chrome |
| `tests/` | Triage cases, the triage test runner and the static site checker |

## Editing and rebuilding

1. Change the wording in `src/content.json`. In strings, `[text](page.html#id)` makes a link. Te reo terms listed in `mi` are given `lang="mi"` automatically.
2. Rebuild and check from the folder that holds `index.html` (Node 18 or later, nothing to install):

```
node build/build.mjs
node tests/check-site.mjs
node tests/run-triage-tests.cjs
```

Asset URLs carry a content hash (`site.css?v=…`) so browsers never run a stale copy; the build updates it. `screenshots/` holds a reference screenshot of the home page.

Do not edit the generated `.html` files or `assets/data.js` by hand: the next build overwrites them.

`check-site.mjs` fails the build check on any of the following:

- missing `lang` or a te reo term outside `lang="mi"`
- duplicate ids or heading-level jumps
- unlabelled controls or tables without captions
- broken links or anchors, or any external URL other than the Microsoft Form, the playbook prototype and the addresses in the source list (allowed on `sources.html`, `report.html` and the print pages only); links to the live site are checked against the local page and anchor
- inline styles or scripts, which the Content Security Policy would block
- a form that could be submitted, or a policy without `form-action 'none'` (nothing typed may reach the address bar)
- a page or report section without a sources line, or a figure without a number and a source (the sections within a web page are not checked one by one). A figure whose only source was the team itself has an empty `source` in `content.json` and no source line
- a print running head in `assets/site.css` that does not match the title and status line (`meta.draftLine`) in `content.json`
- a Māori data status chip that does not link to the status line on the Māori data page
- the team's forbidden strings, including "procurement hotspot" (it is only ever The Proxima Way) and "research brief"
- a page, the compass card, `assets/data.js` or the CSV that still mentions the retired key question for each dimension
- a deliverable page that does not link its downloads; a Word document that is not a valid package, has a te reo run without the Māori language tag, or contains a forbidden string or a local path; a PDF or PNG that is malformed, names the browser that made it or contains a local address; a PDF or poster image older than its print page (run `node build/export.mjs`)
- a page that is missing from, or not in, the expected page list in the checker; report sections that are not the eleven in `report.sections`, numbered in order after a title block
- a team member's name anywhere but the team block (`about.html` and section 11 of the report) and the author list in the report's title block; the reviewer's, the partner contact's or the mentor's name on a page that did not already name them; an email address, a run of seven or more digits or a university username in any page, asset or Word file. Extra names to refuse go in `tests/private-names.txt`, one per line; that file is not published
- the statement on generative AI not printed once, word for word, on `about.html` and in the report; a team photo without empty `alt`, `width`, `height` and `loading="lazy"`, or a photo on a print page
- a core dimension without two description paragraphs, its target SDG rows (3, 2, 3, 2) and exactly five decisions, in `content.json` and on the compass page and report; a sub-dimension without a definition; a dimension source missing from the source list

## Downloads

Each deliverable's page has a download block, and its card on the home page links the same files:

| Deliverable | Downloads |
|---|---|
| The Compass Framework | A4 PDF report, Word document, compass card (SVG) |
| The Visual Compass Model | A3 poster (PDF) and poster image (PNG); the model page is the digital version |
| The Implementation Playbook | A4 PDF guide with the triage worksheet, decision record and vendor templates and the checklists, Word document, vendor questions (CSV) |

The words come from `exports` in `content.json` and the pages they describe. Links inside the downloads point at the live site (`exports.siteUrl`), so they still work once a file is saved or printed.

The build writes the Word documents itself. The PDFs and the poster image are printed from the print pages by a local Edge or Chrome, so run this after any change that reaches a print page (`content.json`, `assets/site.css` or the build):

```
node build/export.mjs
```

It builds, serves the folder on 127.0.0.1 for the browser, prints, records what each file was printed from in `assets/exports.json`, then builds again so the download sizes are current. Set `CHROME_PATH` to choose the browser. The browser's name is blanked from the PDFs, and the script stops if a PDF would contain a local address.

## Viewing locally

Open `index.html` directly in a browser: the site works from `file://`. Or serve the folder, for example `python -m http.server 8000` from the folder that holds `index.html`, then go to http://localhost:8000/.

## Deploying

Every path is relative, so the folder can be published as it is:

- **GitHub Pages**: push the folder contents to a repository and set Pages to deploy from that branch and folder.
- **Netlify or Cloudflare Pages**: drag the folder in, or connect the repository with no build command and the repository root as the publish directory.
- **Vercel**: import the repository, framework preset "Other", no build command, the repository root as the output directory.

After deploying, open the live URL and repeat the checks in `QA.md` under "Live deploy".
