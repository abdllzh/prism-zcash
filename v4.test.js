const test = require('node:test')
const assert = require('node:assert/strict')
const p = require('./core.js')
const suite = require('./suite.js')
const sdk = require('./sdk.js')
const fs = require('node:fs')
const request = (amount = '0.05', options = {}) =>
  sdk.createRequest({ address: p.example, amount, ...options })
const expected = request()
const split = request('0.04') + '&address.1=' + p.transparent + '&amount.1=0.01'
test('equal totals can mask a split', () => {
  assert.equal(p.verified(expected).total, p.verified(split).total)
  const report = sdk.verifyPayment({ expected, received: split })
  assert.equal(report.ok, false)
  assert.deepEqual(report.changes, [
    { index: 0, field: 'amount' },
    { index: 1, field: 'added' },
  ])
  assert.equal(report.transparentCount, 1)
  assert.ok(!JSON.stringify(report).includes(p.example))
})
test('ESM exposes the same methods', async () => {
  const es = await import('./sdk.mjs')
  assert.equal(es.default, sdk)
  assert.ok(es.verifyPayment({ expected, received: expected }).ok)
})
test('reject ambiguous amounts and non-string fields', () => {
  for (const v of [0.05, 1n, null, '0.000000001', '-1', '0', '1e3']) assert.throws(() => request(v))
  assert.throws(() => request('1', { label: {} }))
})
test('malformed links never pass equality', () => {
  for (const uri of [42, '', 'zcash:', 'x'.repeat(4097), expected + '&amount=0.05']) {
    assert.throws(() => sdk.verifyPayment({ expected: uri, received: uri }))
    assert.throws(() => sdk.privacyScan(uri))
  }
})
test('scan classifies sensitive fields without their values', () => {
  const fields = { memo: 'test@example.org', label: 'call +996 555 123 456', message: 'abc\u200bdef' }
  const flags = sdk.privacyScan(request('1', fields))
  for (const [field, kind] of [
    ['memo', 'email'],
    ['label', 'phone'],
    ['message', 'invisible'],
  ]) {
    assert.ok(flags.some((f) => f.field === field && f.kind === kind))
    assert.ok(!JSON.stringify(flags).includes(fields[field]))
  }
  assert.equal(flags.filter((f) => f.kind === 'visible').length, 3)
})
test('Unshielded output identified by its own index', () => {
  assert.deepEqual(sdk.privacyScan(split), [
    { index: 0, kind: 'shielded', field: 'address' },
    { index: 1, kind: 'public', field: 'address' },
  ])
})
test('unified address distinguishes optional transparent receiver', () => {
  assert.deepEqual(
    sdk.privacyScan(suite.cases[0].uri).map((f) => f.kind),
    ['shielded', 'fallback', 'visible'],
  )
})
test('no false phone alert on example memo', () => {
  assert.deepEqual(
    sdk.privacyScan(request('1', { memo: 'Workshop pass #42' })).map((f) => f.kind),
    ['shielded', 'visible'],
  )
})
test('public Zingo results cover the six accepted cases', () => {
  const results = require('./compat/zingo/results.json')
  assert.deepEqual(
    results.map((r) => r.id),
    suite.cases.filter((c) => c.expected === 'agree').map((c) => c.id),
  )
  const code = fs
    .readFileSync(require.resolve('./site.js'), 'utf8')
    .replace(/\s/g, '')
    .replaceAll("'", '"')
  assert.ok(code.includes(JSON.stringify(results.map((r) => r.result))))
})
test('SDK handles all built-in pairs under the same profile', () => {
  for (const item of suite.cases) {
    const pair = { expected: item.uri, received: item.uri }
    if (item.expected === 'agree') assert.ok(sdk.verifyPayment(pair).ok)
    else assert.throws(() => sdk.verifyPayment(pair))
  }
})
