# Chirag Gupta — Backend Software Engineer

Static portfolio for projects, experience, upstream contributions, research, education, and contact links. Generated HTML holds the career, research and contribution content; vanilla JavaScript renders the interactive project and credential explorers. There is no runtime data fetch.

## Run locally

```sh
node scripts/build-portfolio.mjs
python -m http.server 8000
```

Open `http://localhost:8000`.

The build command renders the public snapshots in `data/` into `index.html`. Re-run it after editing those files.

## Maintenance

Refresh upstream pull-request states from GitHub, then regenerate the page:

```sh
node scripts/update-open-source.mjs
node scripts/build-portfolio.mjs
```

The updater uses `GITHUB_TOKEN`/`GH_TOKEN` when set, otherwise an available `gh auth token`, otherwise GitHub's anonymous API. It preserves the current snapshot if an API request or integrity check fails.

Run checks with `node --test`, `node --check assets/js/portfolio.js`, and `node --check assets/js/resume-viewer.js`.

## Video demos

Project cards link to related videos from [Chirag_IDK on YouTube](https://www.youtube.com/channel/UCqtvPQoHw2BAwggqHbW097Q).

## Deploy

Deploy the repository root as a static site with Vercel, GitHub Pages, or another static host. `index.html` is the entry point; `resume/` is a static Vercel-compatible route.

## Resume library

`data/resumes.json` is the source of truth for the six role IDs, titles, PDF paths, version dates, link counts, and sole default (`backend`). Run the generator after changing the inventory:

```sh
node scripts/build-portfolio.mjs
```

To replace the PDFs, prepare a ZIP containing exactly the filenames listed as `sourceFilename` in the inventory, then run:

```sh
python scripts/import-resumes.py --archive path/to/Chirag_Gupta_Final_Resume_Library.zip --replace
node scripts/build-portfolio.mjs
node scripts/import-resumes.py --verify-public
```

The importer requires Python and PyMuPDF (`python -m pip install PyMuPDF`). It writes only sanitized copies under `assets/resumes/`; the input archive stays unchanged. It irreversibly removes phone text while retaining selectable text and non-phone links. For an additional role, update the inventory and its six-role validation/tests together before importing the matching complete ZIP.

Current desktop/mobile captures: `reports/screenshots/portfolio-desktop.png`, `reports/screenshots/portfolio-mobile.png`, `reports/screenshots/resume-viewer-desktop.png`, and `reports/screenshots/resume-viewer-mobile.png`.

## Privacy

Candidate source JSON, personal photo collections, certificate scans, and source archives stay outside the public repository. The six public PDFs are separate redacted copies; the original uploaded archive is not modified or committed.
