import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');
const nodeRequire = createRequire(import.meta.url);

function load(relative) {
  const file = path.join(root, relative);
  const m = new Module(file);
  m.filename = file;
  m.require = name => (name.startsWith('@/') ? load(`${name.slice(2)}.ts`) : nodeRequire(name));
  m._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, file);
  return m.exports;
}

const SAPLING = `zs1${'q'.repeat(75)}`;
const UNIFIED = `u1${'q'.repeat(100)}`;
const TRANSPARENT = 't1Hsc1LR8yKnbbe3twRp88p6vFfC5t7DLbs';

test('the form refuses Sapling and keeps unified and transparent addresses', () => {
  const { validateZecAddress } = load('app/_components/types.ts');
  for (const addr of [SAPLING, SAPLING.toUpperCase(), `ztestsapling1${'q'.repeat(75)}`, 'zs1short']) {
    assert.match(validateZecAddress(addr), /Sapling \(zs\) addresses can no longer receive ZEC/);
  }
  for (const addr of ['', UNIFIED, TRANSPARENT]) assert.equal(validateZecAddress(addr), null);
  for (const addr of ['u1short', 't1short', `t1${'0'.repeat(33)}`, 'bc1q']) assert.ok(validateZecAddress(addr));
});

test('the quote route refuses a Sapling payout before contacting the provider', async t => {
  process.env.NEAR_ONECLICK_API_KEY = 'test';
  const { POST } = load('app/api/swap/quote/route.ts');
  const upstream = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    upstream.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ quote: {} }), { status: 200 });
  });
  const quote = async (recipient, destinationAsset = 'nep141:zec.omft.near') => {
    const res = await POST(new Request('http://localhost/api/swap/quote', {
      method: 'POST',
      body: JSON.stringify({
        originAsset: 'nep141:eth.omft.near', destinationAsset, amount: '1000', recipient, refundTo: '0xabc',
      }),
    }));
    return { status: res.status, body: await res.json() };
  };

  const refused = await quote(SAPLING);
  assert.equal(refused.status, 400);
  assert.match(refused.body.error, /Sapling \(zs\) addresses can no longer receive ZEC\. Use a u1 or t1 address\./);
  assert.equal((await quote([SAPLING])).status, 400);
  assert.equal(upstream.length, 0);

  assert.equal((await quote(UNIFIED)).status, 200);
  assert.equal((await quote(TRANSPARENT)).status, 200);
  assert.deepEqual(upstream.map(b => b.recipient), [UNIFIED, TRANSPARENT]);
});
