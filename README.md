# Spam Inspector

A free spam email checker that runs entirely in the browser. Paste text, upload a photo, use the live camera or speak the message. It returns Spam, Suspicious or Not spam, a percentage, and every warning sign it found.

- No server, no sign-up, no tracking. Plain HTML, CSS and JavaScript.
- About 60 KB of files, no web fonts, no frameworks. Works offline after the first visit.
- English, Hinglish and Hindi scam wording.
- The optional photo reader (Tesseract.js, about 15 MB) downloads once, only after the user agrees, and is cached.

## Run it locally

Open `index.html` in a browser. Camera and voice need `https://` or `localhost`, so for those run:

    python3 -m http.server 8000

then open http://localhost:8000.

## Test the detection engine

    node tests/run.js
    node tests/hard.js

These are small hand-written sets (56 messages), good for catching regressions. They are not a benchmark. Add real messages you meet to `tests/cases.js`.

## Publish on GitHub Pages

1. Create a public repository named `spam-inspector` on GitHub and upload all these files to the repository root.
2. Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)`. Save.
3. Your site appears at `https://YOUR-USERNAME.github.io/spam-inspector/` within a minute or two.
4. Replace `YOUR-USERNAME` in `index.html` (canonical, og:url, JSON-LD), `robots.txt` and `sitemap.xml` with your GitHub username, then commit.

## Get it on Google Search

1. Go to https://search.google.com/search-console and add a "URL prefix" property with your Pages address.
2. Choose the HTML tag method, copy the `google-site-verification` meta tag into `index.html` (there is a commented line ready), commit, then click Verify.
3. Sitemaps > submit `sitemap.xml`. Then URL Inspection > paste your address > Request indexing.
4. Indexing usually takes a few days to a few weeks.

Nobody can guarantee a number one ranking. What helps, and is already built in: a clear title and description, fast loading, mobile friendly layout, FAQ and app structured data, a sitemap. What you add: a GitHub repository description and topics (`spam-detector`, `phishing`, `email-security`), a link from your GitHub profile and college page, and a short post on Reddit, LinkedIn or a dev blog linking to the site.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page, SEO tags, FAQ |
| `styles.css` | Light and dark styles |
| `engine.js` | Detection rules, link and sender checks, scoring |
| `app.js` | Tabs, photo reader, camera, voice, report |
| `sw.js`, `manifest.webmanifest` | Offline use and installable app |
| `tests/` | Labelled examples for the engine |
