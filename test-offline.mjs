import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.fetch = async () => ({ ok: false, text: async () => '' });
const mod = new Function('AsyncStorage', fs.readFileSync(new URL('./modules/web.js', import.meta.url), 'utf8'))(new Map());

assert.equal(mod.id, 'web-catalog', 'the app knows this module by its id');
assert.equal(mod.type, 'WEB');
for (const name of ['applePage', 'ampGet']) assert.equal(typeof mod[name], 'function', `${name} stays: the module is the Apple Music catalog`);
for (const name of ['getLyrics', 'getMeanings', 'getArtistBio', 'resolveLinks']) {
  assert.equal(mod[name], undefined, `${name} moved to its own module (Lyrics or Trackers), so the app never lists Web Catalog for it`);
}
assert.equal(await mod.applePage('https://evil.example/'), null, 'a full address is refused');
console.log('web catalog: all offline checks passed');
