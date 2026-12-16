# Apple Web

A WEB module (id `web-catalog`, kept so phones that installed it keep it, its settings and its place in the module order): Apple Music web pages (`applePage(path)`), the catalog API (`ampGet(pathAndQuery)`) and animated covers (`getAnimatedArtwork`). It talks only to music.apple.com and amp-api.music.apple.com.

Lyrics, trackers and Wikipedia summaries are their own modules (backroom-app/lyrics, backroom-app/trackers, backroom-app/wikipedia).

Raw URL: https://raw.githubusercontent.com/backroom-app/web-catalog/main/modules/web.js

Test offline with `node test-offline.mjs`.
