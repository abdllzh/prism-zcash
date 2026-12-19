// One or two newline-separated requests on stdin, or one expected URI and --png FILE.
const fs = require('node:fs')
const { verified: parse, report, read } = require('./core')
function fromFile(path) {
  const png = require('./vendor/png.cjs')
  const stat = fs.statSync(path)
  if (!stat.isFile() || stat.size > 5000000) throw Error()
  const raw = fs.readFileSync(path)
  if (
    raw.toString('ascii', 12, 16) !== 'IHDR' ||
    raw[28] !== 0 ||
    raw.readUInt32BE(16) * raw.readUInt32BE(20) > 8000000
  )
    throw Error()
  const { data, width, height } = png.read(raw)
  // Composite onto white, as in the browser. Ignore invisible RGB content.
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 255) continue
    const alpha = data[i + 3] / 255
    for (let k = 0; k < 3; k++) data[i + k] = Math.round(data[i + k] * alpha + 255 * (1 - alpha))
    data[i + 3] = 255
  }
  return read({ data: new Uint8ClampedArray(data), width, height })
}
async function main() {
  const args = process.argv.slice(2)
  if (args.length === 1 && args[0] === '--suite') {
    const cases = require('./suite.js').run()
    const ok = cases.every((row) => row.pass)
    console.log(JSON.stringify({ ok, cases }, null, 2))
    if (!ok) process.exitCode = 1
    return
  }
  if (args.length && (args.length !== 2 || args[0] !== '--png'))
    throw Error('Usage: node check.js [--png FILE | --suite]')
  let input = ''
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) {
    input += chunk
    if (input.length > 8200) throw Error('Input too long.')
  }
  const lines = input.replace(/\r?\n$/, '').split(/\r?\n/)
  if (lines.length > (args.length ? 1 : 2))
    throw Error('Provide one expected URI and at most one candidate.')
  if (args.length) {
    try {
      lines.push(fromFile(args[1]))
    } catch {
      throw Error('Cannot read QR. Use a non-interlaced PNG up to 5 MB and 8 MP.')
    }
  }
  const [expected, candidate] = lines.map(parse)
  const result = candidate
    ? report(expected, candidate)
    : { ok: true, network: 'testnet', payments: expected.payments.length }
  if (!result.ok) process.exitCode = 1
  console.log(JSON.stringify({ compared: !!candidate, ...result }))
}
main().catch((error) => {
  process.exitCode = 2
  console.error(JSON.stringify({ ok: false, error: error.message }))
})
