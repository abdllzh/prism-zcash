// Same deterministic compatibility runner in the browser and CI. Public fixtures only.
const Matrix = (() => {
  const browser = typeof module === 'undefined'
  const p = browser ? Prism : require('./core.js')
  const s = browser ? Suite : require('./suite.js')
  const z = browser ? ZingoLab : require('./vendor/zingo.js')
  z.setFixtures([p.example, p.transparent, s.unified])
  const versions = ['Prism 6.0', 'Rust zip321 0.8.0', 'Zingo β 3.1.0-361', 'Zingo β 3.1.1-362']
  const presets = {
    en: ['English', 'a'],
    ru: ['Русский', 'а'],
    kk: ['Қазақша', 'қ'],
    ky: ['Кыргызча', 'ң'],
    emoji: ['Emoji', '🌍'],
  }
  const sizes = [
    512, 511, 510, 508, 504, 500, 496, 480, 448, 416, 384, 320, 256, 192, 128, 96, 64, 32, 16, 8,
  ]
  const amounts = [
    '0.00000001',
    '0.00000002',
    '0.00000009',
    '0.00000010',
    '0.000001',
    '0.00001',
    '0.0001',
    '0.001',
    '0.01',
    '0.10',
    '1',
    '1.0',
    '1.00000001',
    '2.34567891',
    '123.456',
    '1000.125',
  ]
  // Fill the exact byte budget with complete symbols and, if needed, trailing ASCII.
  function fill(key, budget) {
    const symbol = presets[key][1],
      width = p.bytes(symbol).length
    return symbol.repeat(Math.floor(budget / width)) + 'a'.repeat(budget % width)
  }
  function generate() {
    const list = []
    for (const [network, address] of [
      ['sap', p.example],
      ['ua', s.unified],
    ]) {
      for (const size of sizes)
        for (const key of Object.keys(presets)) {
          const memo = fill(key, size)
          list.push({
            id: network + '-' + key + '-' + size,
            group: 'unicode',
            name: presets[key][0] + ' · ' + size + ' B',
            key,
            uri: p.build(address, '1', memo).uri,
          })
        }
      amounts.forEach((amount, i) =>
        list.push({
          id: network + '-amount-' + i,
          group: 'amount',
          name: amount + ' TAZ',
          uri: p.build(address, amount).uri,
        }),
      )
      ;[
        'Thank you',
        'A+B & C',
        '50%',
        'Рахмат',
        'Сәлем',
        'Спасибо',
        'Coffee ☕',
        'Invoice #42',
      ].forEach((t, i) => {
        list.push({
          id: network + '-text-' + i,
          group: 'text',
          name: t,
          uri: p.build(address, '1', '', t, t).uri,
        })
      })
      for (const index of [1, 2, 7, 21]) {
        const uri =
          p.build(address, '1').uri +
          '&address.' +
          index +
          '=' +
          p.transparent +
          '&amount.' +
          index +
          '=0.25'
        list.push({
          id: network + '-pair-' + index,
          group: 'batch',
          name: 'Outputs #0 + #' + index,
          uri,
        })
      }
    }
    return list
  }
  function custom(memo) {
    if (!memo || p.bytes(memo).length > 512) throw Error('Use 1–512 UTF-8 bytes.')
    return { id: null, name: 'Custom memo', group: 'unicode', uri: p.build(p.example, '1', memo).uri }
  }
  async function compareParser(parse, request) {
    const r = await parse(request.uri, { chainName: 'test' })
    if (r.kind === 'error') return { status: 'refused', reason: r.errorKey }
    const t = r.target,
      x = request.payments[0]
    const fields = []
    if (request.payments.length !== 1) fields.push('count')
    if (x.address !== t.address) fields.push('address')
    if (!Number.isFinite(t.amount) || BigInt(Math.round(t.amount * 1e8)) !== x.units)
      fields.push('amount')
    for (const field of ['memo', 'message', 'label']) {
      if ((t[field === 'memo' ? 'memoString' : field] ?? '') !== x[field]) fields.push(field)
    }
    if (fields.length) return { status: 'different', reason: fields.join(', ') }
    return { status: 'match' }
  }
  async function run(item) {
    const { request, decoded, verdict } = p.inspect(item.uri)
    if (!request || !decoded || verdict !== 'agree')
      throw Error('Input outside the shared Prism and Rust profile.')
    const [older, newer] = await Promise.all([
      compareParser(z.before, request),
      compareParser(z.after, request),
    ])
    const memo = request.payments[0].memo
    return {
      ...item,
      receiver: request.payments[0].type,
      bytes: p.bytes(memo).length,
      units: memo.length,
      characters: [...memo].length,
      count: request.payments.length,
      outcomes: [{ status: 'match' }, { status: 'match' }, older, newer],
      changed: older.status !== newer.status || older.reason !== newer.reason,
      differs: older.status !== 'match' || newer.status !== 'match',
    }
  }
  async function all(onProgress) {
    const items = generate(),
      rows = []
    for (const item of items) {
      rows.push(await run(item))
      if (onProgress && rows.length % 32 === 0) await onProgress(rows.length, items.length)
    }
    return rows
  }
  function summary(rows) {
    const differences = rows.filter((r) => r.differs).length
    return {
      cases: rows.length,
      matched: rows.length - differences,
      differences,
      versionChanges: rows.filter((r) => r.changed).length,
    }
  }
  // Reports always regenerate the public case by ID. No form or URI is copied.
  async function report(id) {
    const item = generate().find((c) => c.id === id)
    if (!item) throw Error('Only built-in examples can be exported.')
    const r = await run(item)
    return [
      '# Prism Lab 6.0 · ZIP 321 compatibility report',
      '',
      'Public testnet fixture `' + r.id + '` · ' + r.receiver + ' · ' + r.count + ' payment(s)',
      'Memo size in UTF-8 bytes / UTF-16 code units / Unicode code points — ' +
        [r.bytes, r.units, r.characters].join(' / '),
      '',
      '| Parser | Compared with fixture | Detail |',
      '| --- | --- | --- |',
      ...r.outcomes.map(
        (v, i) =>
          '| ' + versions[i] + ' | ' + v.status + ' | ' + (v.reason || 'Decoded fields agree') + ' |',
      ),
      '',
      'Version difference — ' + (r.changed ? 'yes' : 'no'),
      '',
      '## Reproduce',
      '',
      'From the Prism Lab 6.0 checkout with Node 24, run',
      '',
      '    node matrix.cjs --case ' + r.id,
      '',
      'The command regenerates the public request. No user input is included.',
      'Reference parsers must agree on every payment. Zingo is compared on payment count, address, amount, memo, message and label.',
      'Address checks are simulated for Zingo. This measures parser code only. A policy difference may be intentional.',
      'See compat/README.md for exact revisions. No funds sent.',
      '',
    ].join('\n')
  }
  return { versions, presets, fill, generate, custom, run, all, summary, report }
})()
if (typeof module !== 'undefined') module.exports = Matrix
