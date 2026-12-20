const test = require('node:test')
const assert = require('node:assert/strict')
const m = require('./matrix.js')
const p = require('./core.js')
const items = m.generate()
const run = (id) => m.run(items.find((x) => x.id === id))
test('256 reproducible unique public ZIP 321 fixtures', () => {
  assert.equal(items.length, 256)
  for (const field of ['id', 'uri']) assert.equal(new Set(items.map((i) => i[field])).size, 256)
  assert.deepEqual(items, m.generate())
})
test('all generated fixtures survive the two reference parsers', () => {
  for (const item of items) assert.equal(p.inspect(item.uri).verdict, 'agree', item.id)
})
test('every Unicode size is measured in UTF-8 with complete code points', () => {
  for (const item of items.filter((c) => c.key)) {
    const memo = p.verified(item.uri).payments[0].memo
    assert.equal(p.bytes(memo).length, Number(item.id.split('-')[2]))
    assert.equal(memo.includes('�'), false)
  }
})
test('same UTF-8 budget, different results across scripts', async () => {
  for (const key of Object.keys(m.presets)) {
    const r = await run('sap-' + key + '-512')
    assert.equal(r.bytes, 512)
    assert.equal(r.units, key === 'en' ? 512 : 256)
    assert.equal(r.characters, key === 'emoji' ? 128 : r.units)
    for (const v of r.outcomes.slice(2))
      assert.deepEqual(
        v,
        key === 'en' ? { status: 'refused', reason: 'uris.memo-too-long' } : { status: 'match' },
      )
  }
})
test('ASCII control at 511 matches. 513 is rejected outside the corpus', async () => {
  assert.equal((await run('sap-en-511')).differs, false)
  assert.throws(() => m.custom('a'.repeat(513)))
  assert.throws(() => m.custom('🌍'.repeat(129)))
})
test('two tagged parsers distinguish a truncated result and a refusal', async () => {
  const row = await run('sap-pair-1')
  assert.equal(row.changed, true)
  assert.deepEqual(row.outcomes.slice(2), [
    { status: 'different', reason: 'count' },
    { status: 'refused', reason: 'uris.multiple-payments' },
  ])
})
test('version changes are a subset of differences', async () => {
  const rows = await m.all()
  assert.deepEqual(m.summary(rows), { cases: 256, matched: 246, differences: 10, versionChanges: 8 })
  assert.ok(rows.every((r) => !r.changed || r.differs))
})
test('private values never appear in result exports or generated reports', async () => {
  const example = m.custom('Invoice test@example.org')
  const local = await m.run(example)
  assert.equal(local.id, null)
  await assert.rejects(m.report(null))
  await assert.rejects(m.report('user@example.org'))
  const md = await m.report('sap-en-512')
  assert.ok(![p.example, 'test@example.org', 'zcash:', 'aaaaaaa'].some((value) => md.includes(value)))
  assert.match(md, /node matrix.cjs --case sap-en-512/)
})
test('custom mixed-script request preserves the entered text', async () => {
  const memo = 'Салам · Сәлем · Hi · 🌍'
  const r = await m.run(m.custom(memo))
  assert.equal(r.differs, false)
  assert.equal(r.units, memo.length)
  assert.equal(r.bytes, Buffer.byteLength(memo))
})
test('the browser Zingo parser matches the standalone six-case replay', async () => {
  const cases = require('./suite.js').cases
  for (const { id, result, reason } of require('./compat/zingo/results.json')) {
    const r = await m.run(cases[id - 1])
    assert.equal(r.outcomes[3].status, result)
    assert.equal(r.outcomes[3].reason ?? null, reason)
  }
})
