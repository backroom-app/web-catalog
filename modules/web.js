/* @8spine-meta
 * type: WEB
 * category: modules
 */

// Apple Music catalog: web pages and catalog API. Lyrics and trackers are their own modules.

const web = (function () {

    // Fetches public music.apple.com web pages for apps that parse them.
    // applePage(path) -> HTML of https://music.apple.com/<path>, or null.

    const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

    async function applePage(path) {
        path = String(path || '').replace(/^\/+/, '');
        if (!path || path.indexOf('://') !== -1) return null;
        try {
            const res = await Promise.race([
                fetch('https://music.apple.com/' + path, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' } }),
                new Promise(function (r) { setTimeout(function () { r(null); }, 12000); }),
            ]);
            if (!res || res.status < 200 || res.status > 299) return null;
            return await res.text();
        } catch (e) {
            return null;
        }
    }

    // ---- catalog API: uses the developer token the website's own player ships in its JS bundle ----

    let token = null;      // { value, exp }
    let tokenTask = null;

    function expiry(jwt) {
        try {
            let p = jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            while (p.length % 4) p += '=';
            const c = JSON.parse(atob(p));
            return typeof c.exp === 'number' ? c.exp : null;
        } catch (e) { return null; }
    }

    function usable(t) { return t && t.exp && (t.exp - Date.now() / 1000) > 60; }

    async function get(url, headers, ms) {
        try {
            const res = await Promise.race([fetch(url, { headers: headers }),
                new Promise(function (r) { setTimeout(function () { r(null); }, ms || 10000); })]);
            return res ? { status: res.status, text: await res.text() } : null;
        } catch (e) { return null; }
    }

    function ampRaw(pathAndQuery, value) {
        return get('https://amp-api.music.apple.com/v1/catalog/' + pathAndQuery, {
            'Authorization': 'Bearer ' + value, 'Origin': 'https://music.apple.com',
            'Accept': 'application/json', 'User-Agent': UA,
        });
    }

    async function readToken() {
        const page = await applePage('us/search?term=music');
        if (!page) return null;
        const re = /<script[^>]*src="(\/assets\/index[^"]*\.js)"/g;
        const paths = []; let m;
        while ((m = re.exec(page))) paths.push(m[1]);
        const bundle = paths.find(function (x) { return x.indexOf('-legacy') === -1; }) || paths[0];
        if (!bundle) return null;
        const js = await get('https://music.apple.com' + bundle, { 'User-Agent': UA }, 30000);
        if (!js || js.status !== 200) return null;
        const seen = {}, found = [];
        function add(v) { if (v.length > 100 && v.indexOf('eyJ') === 0 && !seen[v]) { seen[v] = 1; found.push(v); } }
        const decl = /developerToken:\s*(\w+)/.exec(js.text);
        if (decl) {
            const r = new RegExp('\\b' + decl[1] + '\\s*=\\s*"(eyJ[A-Za-z0-9_\\-\\.]+)"', 'g'); let n = 0;
            while ((m = r.exec(js.text)) && n++ < 2) add(m[1]);
        }
        const scan = /"(eyJ[A-Za-z0-9_\-\.]{150,})"/g; let k = 0;
        while ((m = scan.exec(js.text)) && k++ < 6) add(m[1]);
        for (const v of found) {
            const probe = await ampRaw('us/search/suggestions?term=music&kinds=terms&l=en-US&platform=web', v);
            if (probe && probe.status !== 401 && probe.status !== 403) return { value: v, exp: expiry(v) };
        }
        return null;
    }

    async function bearer(force) {
        if (!force && usable(token)) return token;
        if (!force && !token) {
            try { const saved = JSON.parse((await AsyncStorage.getItem('token')) || 'null'); if (usable(saved)) return (token = saved); } catch (e) {}
        }
        if (!tokenTask) {
            tokenTask = readToken().then(function (t) {
                token = t; tokenTask = null;
                if (t) AsyncStorage.setItem('token', JSON.stringify(t)).catch(function () {});
                return t;
            });
        }
        return tokenTask;
    }

    // JSON text of https://amp-api.music.apple.com/v1/catalog/<pathAndQuery>, or null.
    async function ampGet(pathAndQuery) {
        const p = String(pathAndQuery || '').replace(/^\/+/, '');
        if (!p || p.indexOf('://') !== -1) return null;
        let t = await bearer(false);
        if (!t) return null;
        let res = await ampRaw(p, t.value);
        if (res && (res.status === 401 || res.status === 403)) {
            t = await bearer(true);
            if (!t) return null;
            res = await ampRaw(p, t.value);
        }
        return res && res.status >= 200 && res.status <= 299 ? res.text : null;
    }

    // An album's motion cover: { video } (HLS master URL), or null. type: 'square' | 'tall'.
    async function getAnimatedArtwork(albumID, storefront, type) {
        const sf = /^[a-z]{2}$/.test(String(storefront || '')) ? storefront : 'us';
        const json = await ampGet(sf + '/albums/' + encodeURIComponent(String(albumID)) + '?extend=editorialVideo&l=en-US&platform=web');
        if (!json) return null;
        let ev;
        try { ev = JSON.parse(json).data[0].attributes.editorialVideo; } catch (e) { return null; }
        if (!ev) return null;
        const keys = type === 'tall' ? ['motionDetailTall', 'motionTallVideo3x4', 'motionDetailSquare'] : ['motionDetailSquare', 'motionSquareVideo1x1', 'motionDetailTall'];
        for (const k of keys) if (ev[k] && ev[k].video) return { video: ev[k].video };
        return null;
    }
    return {
        id: 'web-catalog',
        name: 'Web Catalog',
        version: '1.2.0',
        type: 'WEB',
        description: 'Catalog web pages and catalog API: search ranking, suggestions, playlists, album notes, artist pages, animated covers.',
        applePage: applePage,
        ampGet: ampGet,
        getAnimatedArtwork: getAnimatedArtwork,
    };
})();

const wikipedia = (function () {

    // Wikipedia text for an artist or an album: the English summary of the Wikidata item, credited by the app.
    // getDescription({ kind: 'artist', artist }) or ({ kind: 'album', title, artist }) -> { text, title } or null.

    const WIKIDATA = 'https://www.wikidata.org/w/api.php';
    const SUMMARY = 'https://en.wikipedia.org/api/rest_v1/page/summary/';
    const HEADERS = { 'User-Agent': 'Backroom/1.0 (iOS)', 'Accept': 'application/json' };
    const TIMEOUT_MS = 20000;
    const ALBUM = 'Q482994';

    function query(params) {
        return Object.keys(params).sort().map(function (k) {
            return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
        }).join('&');
    }

    async function json(url) {
        let timer;
        const timeout = new Promise(function (resolve) { timer = setTimeout(function () { resolve(null); }, TIMEOUT_MS); });
        try {
            const res = await Promise.race([fetch(url, { headers: HEADERS }).catch(function () { return null; }), timeout]);
            if (!res || !res.ok) return null;
            return JSON.parse(await res.text());
        } catch (e) { return null; } finally { clearTimeout(timer); }
    }

    function folded(name) {
        return String(name || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    }

    function search(term) {
        return json(WIKIDATA + '?' + query({ action: 'wbsearchentities', search: term, language: 'en', uselang: 'en', type: 'item', limit: '10', format: 'json' }));
    }

    function entity(id) {
        return json(WIKIDATA + '?' + query({ action: 'wbgetentities', ids: id, props: 'claims|sitelinks', sitefilter: 'enwiki', format: 'json' }));
    }

    function words(text) { return String(text || '').toLowerCase().split(/[^\p{L}]+/u); }

    const MUSICIAN_WORDS = ['singer', 'rapper', 'musician', 'band', 'group', 'songwriter', 'producer', 'dj',
        'duo', 'composer', 'vocalist', 'guitarist', 'pianist', 'drummer', 'music'];

    function isMusician(description) {
        if (typeof description !== 'string') return false;
        const all = words(description);
        return MUSICIAN_WORDS.some(function (w) { return all.indexOf(w) !== -1; });
    }

    function artistCandidates(found, name) {
        const wanted = folded(name);
        const hits = (found && found.search) || [];
        const exact = hits.filter(function (h) {
            return /^Q/.test(h.id || '') && typeof h.label === 'string' && folded(h.label) === wanted && isMusician(h.description);
        });
        return exact.slice(0, 3).map(function (h) { return h.id; });
    }

    function albumCandidates(found, title) {
        const wanted = folded(title);
        return ((found && found.search) || []).filter(function (h) {
            return /^Q/.test(h.id || '') && typeof h.label === 'string' && folded(h.label) === wanted
                && typeof h.description === 'string' && words(h.description).indexOf('album') !== -1;
        }).slice(0, 3).map(function (h) { return h.id; });
    }

    function item(data, id) { return data && data.entities && data.entities[id]; }

    function values(claims, property) {
        return ((claims && claims[property]) || []).map(function (c) {
            const v = c && c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value;
            return v && v.id;
        }).filter(Boolean);
    }

    function englishTitle(data, id) {
        const links = item(data, id) && item(data, id).sitelinks;
        const title = links && links.enwiki && links.enwiki.title;
        return title ? title : null;
    }

    function isAlbum(data, id, performers) {
        const claims = item(data, id) && item(data, id).claims;
        if (values(claims, 'P31').indexOf(ALBUM) === -1) return false;
        const made = values(claims, 'P175');
        return performers.some(function (p) { return made.indexOf(p) !== -1; });
    }

    async function summary(title) {
        const page = encodeURIComponent(title.replace(/ /g, '_'));
        const found = await json(SUMMARY + page);
        if (!found || found.type === 'disambiguation' || typeof found.extract !== 'string' || typeof found.title !== 'string') return null;
        const text = found.extract.split(/\s+/).filter(Boolean).join(' ');
        return text ? { text: text, title: found.title } : null;
    }

    async function artistText(name) {
        for (const id of artistCandidates(await search(name), name)) {
            const title = englishTitle(await entity(id), id);
            if (title) return summary(title);
        }
        return null;
    }

    async function albumText(title, artist) {
        const performers = artistCandidates(await search(artist), artist);
        if (!performers.length) return null;
        for (const id of albumCandidates(await search(title), title)) {
            const data = await entity(id);
            const page = englishTitle(data, id);
            if (page && isAlbum(data, id, performers)) return summary(page);
        }
        return null;
    }

    async function getDescription(input) {
        try {
            const artist = String((input && input.artist) || '').trim();
            if (!artist) return null;
            if (input.kind === 'album') {
                const title = String(input.title || '').trim();
                return title ? await albumText(title, artist) : null;
            }
            return await artistText(artist);
        } catch (e) { return null; }
    }

    return {
        id: 'wikipedia',
        name: 'Wikipedia',
        version: '1.0.0',
        type: 'WEB',
        description: 'Wikipedia summaries for artists and albums.',
        getDescription: getDescription,
    };
})();

const META = ['id', 'name', 'version', 'type', 'description'];
function strip(o) { const c = Object.assign({}, o); META.forEach(function (k) { delete c[k]; }); return c; }

return Object.assign(strip(web), strip(wikipedia), {
    id: 'web-catalog',
    name: 'Web Catalog',
    version: '3.2.0',
    type: 'WEB',
    hosts: ['music.apple.com', 'amp-api.music.apple.com', 'www.wikidata.org', 'en.wikipedia.org'],
    description: 'Sources from Apple Music\'s public pages and API and from Wikipedia: catalog search, playlists, artist pages, animated covers and Wikipedia summaries.',
});
