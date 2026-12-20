'use strict'
async function main() {
  const matrix = require('./matrix.js')
  const guard = require('./guard.js')
  const [id, ...args] = process.argv.slice(2)
  if (
    !['361', '362'].includes(id) ||
    new Set(args).size !== args.length ||
    args.some((a) => !['--json', '--markdown', '--require-all'].includes(a)) ||
    (args.includes('--json') && args.includes('--markdown'))
  )
    throw Error('Usage: node release-check.cjs <361|362> [--require-all] [--json|--markdown]')
  const result = guard.compare(await matrix.all(), id, args.includes('--require-all'))
  if (args.includes('--json')) console.log(JSON.stringify(result, null, 2))
  else if (args.includes('--markdown')) process.stdout.write(guard.markdown(result))
  else {
    console.log('Prism Lab 6.0 / ' + result.policy + ' / ' + result.cases + ' public testnet cases')
    for (const b of [result.before, result.after]) {
      console.log(
        'Beta ' +
          b.id +
          '   ' +
          b.match +
          ' match   ' +
          b.changed +
          ' changed   ' +
          (b.refused + b.unexpected) +
          ' refused   ' +
          b.decision,
      )
    }
    console.log(
      'Candidate ' +
        result.after.id +
        '   ' +
        result.after.decision +
        '   ' +
        result.after.blocking +
        ' blocking cases',
    )
    console.log('Parser only. Zingo address checks simulated.')
  }
  process.exitCode = result.after.blocking ? 1 : 0
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 2
})
