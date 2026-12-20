import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import worker from '../worker.js';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('README.md', 'utf8').match(/CREATE TABLE IF NOT EXISTS daily .*?;/)[0]);
const env = { COUNTS: { prepare: sql => ({ bind: (...args) => ({ run: () => db.prepare(sql).run(...args) }) }) } };
const origin = 'https://eugenbarbulescu.com';
const sent = [];
const listeners = {};
const preferences = new Map();
const localStorage = {
  getItem: key => preferences.get(key) ?? null,
  setItem: (key, value) => preferences.set(key, value),
  removeItem: key => preferences.delete(key)
};
const context = {
  URL, URLSearchParams, navigator: {}, localStorage,
  location: new URL(origin + '/work/linear-algebra/?utm_source=hn&ignored=private#v1=private'),
  document: { referrer:'https://example.org/private', addEventListener: (key, fn) => { listeners[key] = fn; } },
  fetch: async (path, init) => { sent.push([path, init]); },
};
const script = readFileSync('public/js/count.js', 'utf8');
runInNewContext(script, context);
listeners.click({isTrusted:true, button:0, target:{closest: () => new URL('https://x.com/Erupturatis_')}});
listeners['playground:interact']();
listeners['playground:copy']();
context.navigator.globalPrivacyControl = true;
runInNewContext(script, context);
context.navigator.globalPrivacyControl = false;
context.navigator.doNotTrack = '1';
runInNewContext(script,context);
delete context.navigator.doNotTrack;
for (const navigator of [{webdriver:true}, {userAgent:'Mozilla/5.0 HeadlessChrome/150'}]) {
  runInNewContext(script, {...context, navigator});
}
runInNewContext(script, {...context, localStorage:{getItem(){throw Error('blocked')}}});
assert.equal(sent.length, 4);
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
  [['hn','playground','copy',2],['hn','playground','interact',2],['hn','playground','view',2],['hn','playground','x',2]]);
console.log('Verified source filtering, privacy opt-out, click counting and aggregation.');

// Exercise the same delegated listener on the Work page and the playground.
context.navigator.globalPrivacyControl = false;
context.location = new URL(origin + '/work/');
runInNewContext(script, context);
const tap = (href, button=0, isTrusted=true) => {
  const target = { closest: selector => selector === 'a[href]' ? (href ? new URL(href, origin) : null) : {} };
  listeners[button ? 'auxclick' : 'click']({target,button,isTrusted});
};
const start = sent.length;
tap('/work/linear-algebra/?secret=private#hidden');
tap('https://github.com/erupturatis', 1);
tap('mailto:private@example.com');
tap(null);
tap('/work/', 2);
tap('/work/', 0, false);
context.location = new URL(origin + '/work/linear-algebra/');
tap(null);
assert.deepEqual(sent.slice(start).map(([path])=>path),[
  '/api/count?source=other&page=work&event=to_playground',
  '/api/count?source=other&page=work&event=github',
  '/api/count?source=other&page=work&event=email',
  '/api/count?source=other&page=work&event=button',
  '/api/count?source=other&page=playground&event=button'
]);
for (const [path, init] of sent.slice(start)) {
  const req = new Request(origin+path, {...init, headers:{Origin:origin}});
  assert.equal((await worker.fetch(req,env)).status,204);
}

// Node's Web Crypto lacks the Workers timingSafeEqual extension.
const { createHash, timingSafeEqual } = await import('node:crypto');
crypto.subtle.timingSafeEqual = timingSafeEqual;
const auth = 'test:local-test-only';
const dashboardEnv = {
  ANALYTICS_DIGEST:createHash('sha256').update(auth).digest('hex'),
  COUNTS:{prepare:sql=>({bind:date=>({all:()=>({results:db.prepare(sql).all(date)})})})}
};
const report = (path, token, bindings=dashboardEnv) => worker.fetch(
  new Request(origin+path,{headers:token ? {Authorization:'Basic '+btoa(token)} : {}}),bindings
);
assert.equal((await report('/analytics')).status,308);
for (const res of [await report('/analytics/'), await report('/analytics/', 'test:wrong'), await report('/analytics/',auth,{})]) {
  assert.equal(res.status,401);
  assert.match(res.headers.get('Cache-Control'),/no-store/);
  assert(!res.headers.has('Location'));
}
db.exec("INSERT INTO daily VALUES ('2020-01-01','direct','work','github',5), (date('now'),'direct','playground','interact',12)");
const result = await report('/analytics/?days=1',auth);
assert.equal(result.status,200);
assert.match(result.headers.get('Cache-Control'),/no-store/);
const html = await result.text();
assert.match(html,/Playground loads with interaction<\/dt><dd>14</);
assert.match(html,/Playground links copied<\/dt><dd>2</);
assert.doesNotMatch(await (await report('/analytics/?page=work',auth)).text(), /Playground links copied/);
assert.match(html,/Total clicks<\/dt><dd>7</);
assert.match(html,/Links to playground<\/dt><dd>1</);
assert.match(await (await report('/analytics/?page=playground',auth)).text(),/Total clicks<\/dt><dd>3</);
assert.match(await (await report('/analytics/?days=all',auth)).text(),/Total clicks<\/dt><dd>12</);
assert.doesNotMatch(await (await report('/analytics/?page=%3Cscript%3E',auth)).text(),/<script>/);
console.log('Verified private click dashboard, time ranges, sections and button counts.');

const page = parseHTML(html).document;
const control = page.querySelector('script[nonce]');
const nonce = control.getAttribute('nonce');
assert(nonce && result.headers.get('Content-Security-Policy').includes("script-src 'nonce-" + nonce + "'"));
assert(!(await report('/analytics/',auth)).headers.get('Content-Security-Policy').includes(nonce));
const openDashboard = () => {
  const {document, window} = parseHTML(html);
  runInNewContext(control.textContent, {document, window, localStorage, navigator:context.navigator});
  return document.querySelector('#exclude');
};
const before = sent.length;
const exclude = openDashboard();
assert.equal(exclude.hidden, false);
assert.equal(exclude.textContent, 'Exclude this device');
exclude.click();
assert.equal(exclude.textContent, 'Include this device');
tap('/work/'); // an already open tab
runInNewContext(script,context); // fresh page load
tap(null);
tap('https://github.com/');
listeners['playground:interact']();
listeners['playground:copy']();
assert.equal(sent.length,before);
const include = openDashboard();
assert.equal(include.textContent, 'Include this device');
include.click();
assert.equal(preferences.size,0);
tap('/work/');
assert.equal(sent.length,before+1);
console.log('Verified browser exclusion, persistence, re-enabling, storage restrictions and automation filtering.');
