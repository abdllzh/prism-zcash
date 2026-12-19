const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const suite = require('../../suite.js')
const p = require('../../core.js')
const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'prism-zingo-'))
const out = path.join(dir, 'parser.cjs')
const local = (f) => path.resolve(__dirname, f)
require('esbuild').buildSync({
  entryPoints: [local('parseZcashURI.ts')],
  alias: { '@app/AppState': local('state.ts'), '@app/utils': local('utils.ts') },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: out,
})
const parse = require(out).default
fs.unlinkSync(out)
fs.rmdirSync(dir)
async function replay() {
  const rows = []
  for (const item of suite.cases.filter((c) => [1, 2, 5, 7, 9, 12].includes(c.id))) {
    const request = p.verified(item.uri)
    globalThis.fixtureAddresses = new Set(request.payments.map((x) => x.address))
    const response = await parse(item.uri, { chainName: 'test' })
    const t = response.target
    const x = request.payments[0]
    const match =
      t &&
      request.payments.length === 1 &&
      t.address === x.address &&
      BigInt(Math.round(t.amount * 1e8)) === x.units &&
      ['label', 'message', 'memo'].every((k) => (t[k === 'memo' ? 'memoString' : k] ?? '') === x[k])
    rows.push({
      id: item.id,
      result: t ? (match ? 'match' : 'diff') : 'refused',
      reason: response.errorKey || null,
    })
  }
  console.log(rows)
  if (process.argv.includes('--save'))
    fs.writeFileSync(local('results.json'), JSON.stringify(rows, null, 2) + '\n')
  else assert.deepEqual(rows, require('./results.json'))
}
replay().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
