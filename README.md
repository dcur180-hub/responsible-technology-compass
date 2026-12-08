# Responsible Technology Compass: website

The written piece for Proxima Consulting, by Future17 Team 20, as a small static website. It has no framework, no dependencies, no tracking and no third-party requests. Fonts are the ones already on the reader's device.

## What is here

| Path | What it is |
|---|---|
| `index.html` | Home: the summary and "Take a bearing" (the triage tool) |
| `tiriti.html` | Māori data (renamed from Te Tiriti on 8 December 2026; the file name and anchors are unchanged so existing links still work) |
| `compass.html` | The Compass Framework: four core dimensions, six sub-dimensions and the compass card |
| `model.html` | The Visual Compass Model: the wheel, triage first, the walk-through |
| `playbook.html` | The Implementation Playbook: the track, the vendor questions, the decision record |
| `examples.html` | Three bearings (one per tier) and the Deloitte and DEWR case study |
| `sdgs.html` | SDG targets and measures |
| `next.html` | Where this goes next |
| `sources.html` | Sources, acknowledgements and colophon |
| `report.html` | Everything above as one printable A4 report (figures numbered 1–16) |
| `assets/site.css` | All styles, including print |
| `assets/triage.js` | The tier logic only (no page code), shared by the site and the tests |
| `assets/tools.js` | The bearing tool, wheel views, vendor questions and decision record |
| `assets/data.js` | Generated: the strings the tools need |
| `assets/vendor-questions-draft.csv`, `assets/compass-card-draft.svg`, `assets/favicon.svg` | Generated downloads and icon |
| `src/content.json` | **All the words.** Edit this, not the HTML |
| `build/build.mjs` | Turns `content.json` into the pages and generated assets |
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
- broken links or anchors, or any external URL other than the Microsoft Form, the playbook prototype and the addresses in the source list (allowed on `sources.html` and `report.html` only)
- inline styles or scripts, which the Content Security Policy would block
- a form that could be submitted, or a policy without `form-action 'none'` (nothing typed may reach the address bar)
- a page or report section without a sources line, or a figure without a number and a source (the sections within a web page are not checked one by one). A figure whose only source was the team itself has an empty `source` in `content.json` and no source line
- a print running head in `assets/site.css` that does not match the title and draft line in `content.json`
- a Māori data status chip that does not link to the status line on the Māori data page
- the team's forbidden strings, including "procurement hotspot" (it is only ever The Proxima Way) and "research brief"
- a page, the compass card, `assets/data.js` or the CSV that still mentions the retired draft question for each dimension
- a core dimension without two description paragraphs, its target SDG rows (3, 2, 3, 2) and exactly five decisions, in `content.json` and on the compass page and report; a sub-dimension without a definition; a dimension source missing from the source list

## Viewing locally

Open `index.html` directly in a browser: the site works from `file://`. Or serve the folder, for example `python -m http.server 8000` from the folder that holds `index.html`, then go to http://localhost:8000/.

## Deploying

Every path is relative, so the folder can be published as it is:

- **GitHub Pages**: push the folder contents to a repository and set Pages to deploy from that branch and folder.
- **Netlify or Cloudflare Pages**: drag the folder in, or connect the repository with no build command and the repository root as the publish directory.
- **Vercel**: import the repository, framework preset "Other", no build command, the repository root as the output directory.

After deploying, open the live URL and repeat the checks in `QA.md` under "Live deploy".
