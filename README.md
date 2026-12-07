# Chirag Gupta — Backend Software Engineer

Static, single-page portfolio for projects, experience, open-source contributions, credentials, and contact links. Built with HTML, CSS, and JavaScript; no package install or build step is required.

## Run locally

```sh
python -m http.server 8000
```

Open `http://localhost:8000`.

The page loads `site-content.js`, a public-safe summary bundle generated from the local candidate JSON files. When those private files are available in the workspace, refresh the bundle with `python build_site_content.py`. The source JSON files remain gitignored and are never fetched by the browser.

## Resume links

Every resume button uses one randomly selected resume per browsing session (`chirag resume new.pdf` or `chirag resume new 2.pdf`). Both resume buttons on the page always point to the same choice.

## Video demos

Project cards link to related videos from [Chirag_IDK on YouTube](https://www.youtube.com/channel/UCqtvPQoHw2BAwggqHbW097Q).

## Screenshots

Polished captures and a LinkedIn-ready collage are in `screenshots/`.

## Deploy

Deploy the repository root as a static site with Vercel, GitHub Pages, or another static host. `index.html` is the entry point.

## Privacy

Candidate source JSON, personal photo collections, certificate scans, and archives are intentionally excluded by `.gitignore`. The site contains only public-facing content and selected optimized assets.
