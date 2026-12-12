# Python Documentation

A static, mobile-friendly documentation reader for GitHub Pages. This project is intentionally dedicated to Python documentation; it no longer includes a code editor, Python runtime, project workspace, or guided lessons.

## What it does

- Hosts the complete official Python 3.14 HTML documentation inside the site in one compressed bundle: `docs/indexes/python-3.14.json.gz`.
- Searches all bundled pages locally, with multi-term matching, title/snippet relevance ranking, and concise result previews.
- Renders full documentation pages in the app, including formatted text, code samples, tables, admonitions, and bundled images.
- Resolves links between Python documentation pages locally, including in-page fragments.
- Caches the version bundle after its first successful load so it can be read offline on supported browsers.
- Responsive reader layout, topic navigation, and persistent light/dark themes.
- No backend, account, or server required.

## Publish with GitHub Pages

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. Wait for the Pages deployment, then open the published URL shown on that settings page.

## Documentation bundles

Each Python minor version is stored as one compressed JSON file. The bundle contains the sanitized, formatted page HTML, searchable terms, snippets, and referenced images. Reading pages does not navigate to docs.python.org.

The bundle is generated from the official HTML ZIP archive by `scripts/build_docs_index.py`. Run the **Build Python documentation index** GitHub Actions workflow manually and enter a minor version (for example, `3.15` once its official HTML archive is published). The workflow commits the resulting single compressed file. The original ZIP and thousands of individual HTML files are not committed.

## Development and validation

Edit `index.html`, `styles.css`, and `app.js` directly. No build step is required.

- `python tests/test_docs_index.py` checks extraction, sanitization, and local link rewriting.
- `node tests/smoke.mjs` runs browser tests for local bundle loading, search, page rendering, internal navigation, theme persistence, and mobile layout.
