import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import worker from '../worker.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('README.md', 'utf8').match(/CREATE TABLE IF NOT EXISTS daily .*?;/)[0]);
const env = { COUNTS: { prepare: sql => ({ bind: (...args) => ({ run: () => db.prepare(sql).run(...args) }) }) } };
const origin = 'https://eugenbarbulescu.com';
const sent = [];
const listeners = {};
const context = {
  URL, URLSearchParams, navigator: {},
  location: new URL(origin + '/work/linear-algebra/?utm_source=hn&ignored=private'),
  document: { referrer:'https://example.org/private', addEventListener: (key, fn) => { listeners[key] = fn; } },
  fetch: async (path, init) => { sent.push([path, init]); },
};
const script = readFileSync('public/js/count.js', 'utf8');
runInNewContext(script, context);
listeners.click({isTrusted:true, button:0, target:{closest: () => new URL('https://x.com/Erupturatis_')}});
context.navigator.globalPrivacyControl = true;
runInNewContext(script, context);
assert.equal(sent.length, 2);
for (const [path, init] of sent) {
  assert.equal(init.credentials, 'omit');
  assert.equal(init.referrerPolicy, 'origin');
  assert(!path.includes('private'));
  const post = (url, from = origin) => worker.fetch(new Request(origin + url, {...init, headers:{Origin:from}}),env);
  assert.equal((await post(path, 'https://example.com')).status, 403);
  assert.equal((await post(path.replace('source=hn', 'source=unknown'))).status, 400);
  for (let i=0;i<2;i++) assert.equal((await post(path)).status, 204);
}
assert.deepEqual(db.prepare('SELECT source,page,event,total FROM daily ORDER BY event').all().map(Object.values),
  [['hn','playground','view',2],['hn','playground','x',2]]);
console.log('Verified source filtering, privacy opt-out, click counting and aggregation.');
