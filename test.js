const p = require('./core')
const assert = require('node:assert/strict')
const test = require('node:test')
const fs = require('node:fs')
const vectors = require('./examples/zip321.json')
const a = p.example
const t = p.transparent
const prefix = 'zcash:' + a + '?amount='
const fields = (first, second) => p.report(p.parse(first), p.parse(second)).changes
const run = (input, ...args) =>
  require('node:child_process').spawnSync(process.execPath, [require.resolve('./check'), ...args], {
    input,
    encoding: 'utf8',
    cwd: __dirname,
  })

test('ZIP 321 single payment with message reproduces the published URI', () => {
  assert.equal(
    p.build(a, '1', 'This is a simple memo.', '', 'Thank you for your purchase').uri,
    vectors.valid[0],
  )
  assert.equal(p.parse(vectors.valid[0]).payments[0].message, 'Thank you for your purchase')
})
test('ZIP 321 two recipients, transparent first, Sapling second with Unicode', () => {
  const r = p.parse(vectors.valid[1])
  assert.equal(p.format(r.total), '124.245')
  assert.deepEqual(
    r.payments.map((x) => x.type),
    ['Transparent', 'Sapling'],
  )
  assert.equal(r.payments[1].memo, 'This is a unicode memo ✨🦄🏆🎉')
  assert.equal(p.read(p.render(r.uri)), r.uri)
})
test('valid custom asset example is outside our profile', () => {
  assert.throws(() => p.parse(vectors.unsupported[0]), /Unsupported parameter/)
})
vectors.invalid.forEach((uri, i) =>
  test('reject ZIP 321 invalid example ' + (i + 1), () => assert.throws(() => p.parse(uri))),
)
for (const memo of ['', 'Салам 🌍', '🌎'.repeat(128)])
  test('round trip ' + p.bytes(memo).length + ' memo bytes', () => {
    const r = p.build(a, '0.00000001', memo)
    assert.equal(r.total, 1n)
    assert.deepEqual(p.parse(p.read(p.render(r.uri))), r)
  })
test('encoding and address boundaries', () => {
  for (const address of [a.slice(0, -1) + 'x', t.slice(0, -1) + 'x', 'zs1bad', '', a + '?amount=2'])
    assert.throws(() => p.build(address, '1'))
  assert.throws(() => p.build(a, '1', 'я'.repeat(257)))
  assert.equal(p.parse(prefix + '21000000').total, 2100000000000000n)
  assert.throws(() => p.parse(prefix + '21000000&address.1=' + a + '&amount.1=1'))
})
test('transparent address with even empty memo is invalid', () => {
  assert.throws(() => p.build(t, '1', 'test'), /Transparent/)
  assert.throws(() => p.parse('zcash:' + t + '?amount=1&memo='), /Transparent/)
})
test('testnet script hash accepted, mainnet pubkey hash excluded', () => {
  const lib = require('./vendor/lib')
  const encode = (prefix) =>
    lib.createBase58check(lib.sha256).encode(Uint8Array.from([...prefix, ...Array(20).fill(12)]))
  assert.equal(p.build(encode([0x1c, 0xba]), '1').payments[0].type, 'Transparent')
  assert.throws(() => p.build(encode([0x1c, 0xb8]), '1'))
})
for (const value of [
  '0',
  '-2',
  '1e3',
  '0.000000001',
  '21000000.00000001',
  '1&amount=2',
  '1&memo=AA==',
  '1&memo=_w',
  '1&memo=+',
  '1&req-new=x',
  '1&address.1=' + a,
  '1&memo=YQ&memo=YQ',
  '1&label=%ff',
  '1&message=%00',
  '1&address=' + a,
])
  test('reject ' + value.slice(0, 20), () => assert.throws(() => p.parse(prefix + value)))
test('literal plus and percent encoding, reordered fields and equivalent decimals', () => {
  const r = p.build(a, '1', '', 'a+b', 'hi & bye')
  const s = 'zcash:?message=hi%20%26%20bye&amount=01.000&label=a+b&address=' + a
  assert.deepEqual(fields(r.uri, s), [])
  assert.deepEqual(fields(r.uri, s.replace('+', '%20')), [{ index: 0, field: 'label' }])
})
test('field differences identify every change', () => {
  const current = p.build(a, '1', 'hello', 'old', 'note')
  assert.deepEqual(
    fields(current.uri, p.build(t, '1.00000001').uri).map((c) => c.field),
    ['address', 'amount', 'memo', 'label', 'message'],
  )
})
test('sparse indices survive comparison and missing indices are recorded', () => {
  const extra = prefix + '1&amount.918=0.01&address.918=' + t
  assert.deepEqual(fields(prefix + '1', extra), [{ index: 918, field: 'added' }])
  assert.deepEqual(fields(extra, prefix + '1'), [{ index: 918, field: 'removed' }])
})
test('report contains no raw payment fields', () => {
  const r = p.build(a, '0.1234', 'private', 'customer', 'session')
  const report = JSON.stringify(p.report(r, p.parse(r.uri + '&address.1=' + t + '&amount.1=0.02')))
  for (const value of [a, t, 'private', 'customer', 'session', '0.1234', '0.02'])
    assert.ok(!report.includes(value))
})
test('CLI separates invalid inputs, comparisons and plain lint checks', () => {
  const link = prefix + '1&memo=SGVsbG8'
  assert.equal(JSON.parse(run(link).stdout).compared, false)
  const ok = run(link + '\n' + link + '\n')
  assert.equal(ok.status, 0)
  assert.equal(ok.stdout.includes(a), false)
  assert.equal(run(link + '\n' + prefix + '2').status, 1)
  assert.equal(run(link + '&amount=1').status, 2)
})
test('CLI tests the actual PNG and catches an additional transfer', () => {
  const input = fs.readFileSync(require.resolve('./examples/expected.txt'), 'utf8')
  assert.equal(run(input, '--png', 'examples/match.png').status, 0)
  const mismatch = run(input, '--png', 'examples/extra.png')
  assert.equal(mismatch.status, 1)
  assert.deepEqual(JSON.parse(mismatch.stdout).changes, [{ index: 1, field: 'added' }])
  assert.equal(run(input, '--png', 'examples/expected.txt').status, 2)
})

const suite = require('./suite.js')
const rust = require('./reference.js')
test('embedded Rust module has no host or network imports', () => {
  const binary = Buffer.from(require('./vendor/rust.js'), 'base64')
  assert.deepEqual(WebAssembly.Module.imports(new WebAssembly.Module(binary)), [])
})
test('both published native examples agree in Rust and Prism', () => {
  for (const uri of vectors.valid) assert.equal(p.inspect(uri).verdict, 'agree')
  assert.equal(suite.cases[1].uri, vectors.valid[1])
  assert.equal(suite.cases[11].uri, vectors.valid[0])
})
test('Unified fixture includes all three known receiver classes', () => {
  const info = rust.address(suite.unified)
  assert.deepEqual(info.receivers, ['Orchard', 'Sapling', 'Transparent'])
  assert.ok(info.canMemo)
  const payment = p.build(suite.unified, '0.005', 'Салам').payments[0]
  assert.equal(payment.type, 'Unified')
  assert.deepEqual(payment.receivers, info.receivers)
})
test('Unified checksum damage and wrong network fail closed', () => {
  const ua = suite.unified
  assert.throws(() => p.build(ua.slice(0, -1) + (ua.endsWith('q') ? 'p' : 'q'), '1'))
  const mainnet =
    'u1qpatys4zruk99pg59gcscrt7y6akvl9vrhcfyhm9yxvxz7h87q6n8cgrzzpe9zru68uq39uhmlpp5uefxu0su5uqyqfe5zp3tycn0ecl'
  assert.ok(rust.address(mainnet))
  assert.throws(() => p.build(mainnet, '1'))
})
test('open amounts and unknown optional fields are valid outside the checkout policy', () => {
  for (const uri of ['zcash:' + a, prefix + '1&campaign=abc']) {
    assert.equal(p.inspect(uri).verdict, 'policy')
    assert.throws(() => p.verified(uri))
  }
})
test('renumbering changes no payment terms', () => {
  const after = p.verified('zcash:?address.7=' + a + '&amount.7=01.0000')
  const report = p.report(p.build(a, '1'), after)
  assert.deepEqual(report.changes, [])
  assert.deepEqual(report.moves, [{ from: 0, to: 7 }])
  assert.equal(report.ok, true)
})
test('moving a payment and changing the value is still a mismatch', () => {
  const after = p.verified('zcash:?address.7=' + a + '&amount.7=1.00000001')
  const report = p.report(p.build(a, '1'), after)
  assert.deepEqual(report.changes, [{ index: 7, field: 'amount' }])
  assert.equal(report.ok, false)
})
test('same total split across two recipients does not match', () => {
  const report = p.report(
    p.build(a, '1'),
    p.verified(prefix + '0.75&address.1=' + t + '&amount.1=0.25'),
  )
  assert.deepEqual(report.changes, [
    { index: 0, field: 'amount' },
    { index: 1, field: 'added' },
  ])
})
test('multiset comparison preserves multiplicity through reindexing', () => {
  const twice = p.verified(prefix + '1&address.8=' + a + '&amount.8=1')
  const once = p.verified('zcash:?address.8=' + a + '&amount.8=1')
  assert.deepEqual(p.report(twice, once).changes, [{ index: 0, field: 'removed' }])
  assert.deepEqual(p.report(once, twice).changes, [{ index: 0, field: 'added' }])
})
test('three-way index permutation is equivalent, reassigned amounts are not', () => {
  const draft = p.verified(
    prefix + '1&address.1=' + t + '&amount.1=2&address.2=' + suite.unified + '&amount.2=3',
  )
  const other = p.verified(
    'zcash:' +
      t +
      '?amount=2&address.1=' +
      suite.unified +
      '&amount.1=3&address.2=' +
      a +
      '&amount.2=1',
  )
  assert.equal(p.report(draft, other).moves.length, 3)
  assert.ok(p.report(draft, other).ok)
  const swapped = p.verified(
    other.uri.replace('amount=2', 'amount=1').replace('amount.2=1', 'amount.2=2'),
  )
  assert.equal(p.report(draft, swapped).ok, false)
})
test('all built-in scenarios reproduce and QR decode when both parsers agree', () => {
  for (const row of suite.run()) {
    assert.ok(row.pass, row.name + ' · ' + row.verdict)
    if (row.verdict === 'agree') {
      const uri = suite.cases[row.id - 1].uri
      assert.equal(p.read(p.render(uri)), uri)
    }
  }
})
test('suite CLI exports only public case outcomes', () => {
  const result = run('', '--suite')
  assert.equal(result.status, 0)
  assert.equal(JSON.parse(result.stdout).cases.length, 12)
  assert.ok(!result.stdout.includes('zcash:'))
})
