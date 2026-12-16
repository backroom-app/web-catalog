import fs from 'node:fs';
import assert from 'node:assert/strict';

globalThis.fetch = async () => ({ ok: false, text: async () => '' });
const mod = new Function('AsyncStorage', fs.readFileSync(new URL('./modules/web.js', import.meta.url), 'utf8'))(new Map());

assert.equal(mod.id, 'web-catalog', 'the app knows this module by its id');
assert.equal(mod.name, 'Apple Web', 'the module is shown as Apple Web (owner, Dec 16)');
assert.equal(mod.type, 'WEB');
assert.deepEqual(mod.hosts, ['music.apple.com', 'amp-api.music.apple.com'], 'it talks only to Apple');
for (const name of ['applePage', 'ampGet']) assert.equal(typeof mod[name], 'function', `${name} stays: the module is the Apple Music catalog`);
for (const name of ['getLyrics', 'getMeanings', 'getArtistBio', 'resolveLinks', 'getDescription']) {
  assert.equal(mod[name], undefined, `${name} moved to its own module (Lyrics, Trackers or Wikipedia), so the app never lists Apple Web for it`);
}
assert.equal(await mod.applePage('https://evil.example/'), null, 'a full address is refused');
console.log('apple web: all offline checks passed');
