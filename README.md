# web-catalog

A WEB module: catalog web pages (`applePage(path)`) and the catalog API (`ampGet(pathAndQuery)`).

Raw URL: https://raw.githubusercontent.com/gliddd4/web-catalog/main/modules/web.js

Wikipedia summaries: `getDescription({ kind: "artist", artist })` or `({ kind: "album", title, artist })` gives `{ text, title }` or null. Test offline with `node test-description.mjs`.
