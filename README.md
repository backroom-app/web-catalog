# Wikipedia

A WEB module (id `wikipedia`): `getDescription({ kind: "artist", artist })` or `({ kind: "album", title, artist })` gives `{ text, title }` (the English Wikipedia summary of the matching Wikidata musician, or of an album item of that title performed by them) or null. Backroom shows it as a low-key "From Wikipedia" block with a credit link, below Apple's own description. It talks only to www.wikidata.org and en.wikipedia.org.

Raw URL: https://raw.githubusercontent.com/backroom-app/wikipedia/main/modules/wikipedia.js

Test offline with `node test-description.mjs`.
