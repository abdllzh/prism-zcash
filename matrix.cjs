const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const m = require('./matrix.js')
async function main() {
  const args = process.argv.slice(2)
  if (args[0] === '--case' && args.length === 2) return process.stdout.write(await m.report(args[1]))
  if (args.length && !(args.length === 1 && ['--check', '--write', '--json'].includes(args[0])))
    throw Error('Usage: node matrix.cjs [--case ID | --check | --write | --json]')
  const rows = await m.all()
  const result = {
    parsers: m.versions,
    summary: m.summary(rows),
    cases: rows.map(({ id, receiver, bytes, units, count, outcomes, uri }) => ({
      id,
      receiver,
      bytes,
      units,
      count,
      outcomes,
      input: createHash('sha256').update(uri).digest('hex'),
    })),
  }
  if (args[0] === '--json') return console.log(JSON.stringify(result, null, 2))
  const baseline = path.join(__dirname, 'compat', 'baseline.json')
  const snapshot = JSON.stringify(result, (k, v) => v, 0)
  const compact =
    JSON.stringify(
      {
        parsers: result.parsers,
        summary: result.summary,
        digest: createHash('sha256').update(snapshot).digest('hex'),
        outliers: rows
          .filter((r) => r.differs)
          .map(({ id, outcomes }) => ({ id, outcomes: outcomes.slice(2) })),
      },
      null,
      2,
    ) + '\n'
  console.log(result.summary)
  if (args[0] === '--write') fs.writeFileSync(baseline, compact)
  else if (args[0] === '--check')
    assert.deepEqual(
      JSON.parse(compact),
      JSON.parse(fs.readFileSync(baseline, 'utf8')),
      'Parser output or fixtures changed. Inspect --json before updating baseline.',
    )
  else
    console.table(
      rows
        .filter((r) => r.differs)
        .map((r) => ({ case: r.id, before: r.outcomes[2].reason, after: r.outcomes[3].reason })),
    )
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
