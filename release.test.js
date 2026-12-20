const test = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const guard = require('./guard.js')
const matrix = require('./matrix.js')
const rows = matrix.all()
const run = (...args) =>
  spawnSync(process.execPath, [require.resolve('./release-check.cjs'), ...args], {
    encoding: 'utf8',
  })
test('integrity distinguishes a partial result from a documented refusal', async () => {
  const report = guard.compare(await rows)
  assert.deepEqual(report.before, {
    id: '361',
    tag: '3.1.0-361',
    match: 246,
    changed: 8,
    refused: 2,
    unexpected: 0,
    blocking: 8,
    decision: 'BLOCK',
  })
  assert.deepEqual(report.after, {
    id: '362',
    tag: '3.1.1-362',
    match: 246,
    changed: 0,
    refused: 10,
    unexpected: 0,
    blocking: 0,
    decision: 'PASS',
  })
  assert.equal(report.exceptions.length, 10)
  assert.equal(report.transitions, 8)
})
test('swapping the candidate reverses each transition', async () => {
  const forward = guard.compare(await rows),
    back = guard.compare(await rows, '361')
  assert.deepEqual(back.after, forward.before)
  assert.deepEqual(back.before, forward.after)
  assert.deepEqual(
    back.exceptions,
    forward.exceptions.map(({ id, before, after }) => ({ id, before: after, after: before })),
  )
  assert.equal(guard.command(back), 'node release-check.cjs 361')
})
test('strict blocks both builds on ten cases', async () => {
  const r = guard.compare(await rows, '362', true)
  for (const b of [r.before, r.after]) {
    assert.equal(b.blocking, 10)
    assert.equal(b.decision, 'BLOCK')
  }
  assert.equal(guard.command(r), 'node release-check.cjs 362 --require-all')
})
test('a refusal on a previously matching case is not allowed', async () => {
  const cases = structuredClone(await rows)
  cases.find((x) => x.id === 'sap-ru-512').outcomes[3] = {
    status: 'refused',
    reason: 'uris.memo-too-long',
  }
  const r = guard.compare(cases)
  assert.equal(r.after.decision, 'BLOCK')
  assert.equal(r.after.unexpected, 1)
})
test('rejecting the entire suite cannot pass', async () => {
  const cases = structuredClone(await rows)
  for (const r of cases) r.outcomes[3] = { status: 'refused', reason: 'uris.multiple-payments' }
  const b = guard.compare(cases).after
  assert.equal(b.blocking, 248)
  assert.equal(b.decision, 'BLOCK')
})
test('changes to a decoded field block even if payment count matches', async () => {
  const cases = structuredClone(await rows)
  cases[1].outcomes[3] = { status: 'different', reason: 'amount, label' }
  assert.equal(guard.compare(cases).after.blocking, 1)
})
test('reject incomplete, duplicate, altered and unknown fixtures or results', async () => {
  const list = await rows
  assert.throws(() => guard.compare(list.slice(1)))
  assert.throws(() => guard.compare(list, '363'))
  assert.throws(() => guard.compare(list, '361', 'yes'))
  for (const change of [
    (r) => (r[0] = r[1]),
    (r) => (r[0].uri += 'x'),
    (r) => r[0].outcomes.pop(),
    (r) => (r[0].outcomes[0].status = 'refused'),
    (r) => (r[0].outcomes[1].status = 'other'),
    (r) => (r[0].outcomes[2] = { status: 'refused' }),
    (r) => (r[0].outcomes[3] = { status: 'unknown' }),
    (r) => (r[0].outcomes[3] = { status: 'different', reason: 'private@example.org' }),
  ]) {
    const copy = structuredClone(list)
    change(copy)
    assert.throws(() => guard.compare(copy))
  }
})
test('release reports expose public ids and safe reasons only', async () => {
  const list = structuredClone(await rows)
  list[0].outcomes[2].reason = 'private@example.org'
  list[2].privateInput = 'private@example.org'
  const r = guard.compare(list)
  for (const doc of [JSON.stringify(r), guard.markdown(r)]) {
    assert.doesNotMatch(doc, /private@example|zcash:|ztestsapling1|utest1/)
    assert.match(doc, /sap-pair-1/)
    assert.match(doc, /unexpected refusal/)
  }
  assert.match(guard.markdown(r), /node matrix.cjs --case sap-pair-1/)
})
test('release CLI has distinct policy and usage exit codes', () => {
  for (const [args, code] of [
    [['361'], 1],
    [['362'], 0],
    [['362', '--require-all'], 1],
    [[], 2],
    [['500'], 2],
    [['362', '--json', '--markdown'], 2],
    [['361', '--typo'], 2],
  ]) {
    const r = run(...args)
    assert.equal(r.status, code, r.stderr)
  }
})
test('release CLI and in-browser engine agree, including on a blocked report', async () => {
  const r = run('361', '--json'),
    md = run('362', '--require-all', '--markdown')
  assert.equal(r.status, 1)
  assert.equal(md.status, 1)
  assert.deepEqual(JSON.parse(r.stdout), guard.compare(await rows, '361'))
  assert.equal(md.stdout, guard.markdown(guard.compare(await rows, '362', true)))
})
