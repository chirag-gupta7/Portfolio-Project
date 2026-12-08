# Chirag Gupta — Backend Software Engineer

Static portfolio for projects, experience, upstream contributions, research, education, and contact links. The core content is HTML; enhancements are plain CSS and JavaScript. There is no runtime data fetch.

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

Run checks with `node --test` and `node --check assets/js/portfolio.js`.

## Video demos

Project cards link to related videos from [Chirag_IDK on YouTube](https://www.youtube.com/channel/UCqtvPQoHw2BAwggqHbW097Q).

## Deploy

Deploy the repository root as a static site with Vercel, GitHub Pages, or another static host. `index.html` is the entry point. `assets/Chirag-Resume.pdf` is the fixed resume link.

## Privacy

Candidate source JSON, personal photo collections, certificate scans, and archives are intentionally excluded by `.gitignore`. The site contains selected public-facing content and optimized assets. Only the fixed recruiter resume is linked; its phone line is redacted.
