// Release decisions use the same freshly replayed public fixtures in Chrome and Node.
const ReleaseGuard = (() => {
  'use strict'
  const m = typeof module === 'undefined' ? Matrix : require('./matrix.js')
  const builds = {
    361: { column: 2, tag: '3.1.0-361', revision: '90f184d85a5f60c0c76c86c5390eb68f700ba5dc' },
    362: { column: 3, tag: '3.1.1-362', revision: 'd921891d3e4472f3bb8e5192221b8ca835ba0b3c' },
  }
  const reasons = new Set(['count', 'address', 'amount', 'memo', 'message', 'label'])
  // Refusals must be expected for this specific input. Rejecting everything cannot pass.
  function classify(item, v) {
    if (v?.status === 'match' && v.reason === undefined) return 'match'
    if (
      v?.status === 'different' &&
      typeof v.reason === 'string' &&
      v.reason.split(', ').every((k) => reasons.has(k))
    )
      return 'changed'
    if (v?.status === 'refused' && typeof v.reason === 'string' && v.reason) {
      if (item.group === 'batch' && v.reason === 'uris.multiple-payments') return 'refused'
      if (['sap-en-512', 'ua-en-512'].includes(item.id) && v.reason === 'uris.memo-too-long')
        return 'refused'
      return 'unexpected'
    }
    throw Error('Incomplete parser result')
  }
  function compare(rows, candidate = '362', strict = false) {
    if (!['361', '362'].includes(candidate) || typeof strict !== 'boolean')
      throw Error('Unknown release configuration')
    const expected = m.generate()
    if (!Array.isArray(rows) || rows.length !== 256 || expected.length !== rows.length)
      throw Error('Expected all 256 public cases')
    const baseline = candidate === '362' ? '361' : '362'
    const ids = [baseline, candidate]
    const totals = ids.map((id) => {
      if (!m.versions[builds[id].column].endsWith(builds[id].tag))
        throw Error('Unexpected parser revision')
      return { id, tag: builds[id].tag, match: 0, changed: 0, refused: 0, unexpected: 0 }
    })
    const exceptions = []
    let transitions = 0
    for (const [i, item] of expected.entries()) {
      const row = rows[i]
      if (
        row?.id !== item.id ||
        row.uri !== item.uri ||
        row.outcomes?.length !== 4 ||
        row.outcomes[0]?.status !== 'match' ||
        row.outcomes[1]?.status !== 'match'
      )
        throw Error('Invalid fixture order, input or reference result')
      const pair = totals.map((b) => {
        const result = row.outcomes[builds[b.id].column]
        const kind = classify(item, result)
        b[kind]++
        // Unknown error payloads may contain input. Never include them in reports.
        const detail =
          kind === 'unexpected'
            ? 'unexpected refusal'
            : kind === 'match'
              ? 'match'
              : kind === 'changed'
                ? 'different: ' + result.reason
                : result.reason
        return { kind, detail }
      })
      const [before, after] = pair
      if (before.detail !== after.detail) transitions++
      if (before.kind !== 'match' || after.kind !== 'match')
        exceptions.push({ id: item.id, before, after })
    }
    for (const b of totals) {
      b.blocking = b.changed + b.unexpected + (strict ? b.refused : 0)
      b.decision = b.blocking ? 'BLOCK' : 'PASS'
    }
    return {
      policy: strict ? 'strict' : 'integrity',
      cases: rows.length,
      before: totals[0],
      after: totals[1],
      transitions,
      exceptions,
    }
  }
  function command(r) {
    return 'node release-check.cjs ' + r.after.id + (r.policy === 'strict' ? ' --require-all' : '')
  }
  function markdown(r) {
    const lines = [
      '# Prism Lab 6.0 · ZIP 321 release review',
      '',
      '**' +
        r.after.decision +
        '** for Zingo Mobile beta ' +
        r.after.tag +
        ' under the ' +
        r.policy +
        ' policy.',
      r.cases +
        ' public testnet requests. ' +
        r.transitions +
        ' outcomes changed between builds. ' +
        r.after.blocking +
        ' candidate results block this policy.',
      '',
      '| Parser | Match | Partial or changed | Allowed refusal types | Unexpected refusals | Decision |',
      '| --- | ---: | ---: | ---: | ---: | --- |',
      ...[r.before, r.after].map(
        (b) =>
          '| ' +
          b.tag +
          ' | ' +
          b.match +
          ' | ' +
          b.changed +
          ' | ' +
          b.refused +
          ' | ' +
          b.unexpected +
          ' | ' +
          b.decision +
          ' |',
      ),
      '',
      'Integrity blocks incomplete or changed fields and unexpected refusals. Only explicit multi-payment refusals on the eight pairs and memo-too-long on the two 512-byte ASCII cases are allowed. Strict mode also blocks those refusals.',
      '',
      '## Reproduce with Node 24',
      '',
      '    ' + command(r),
      '    ' + command(r) + ' --json',
      '',
      'Exit 0 means the selected policy passed. Exit 1 blocks the release. Exit 2 means the check could not run.',
      '',
      '## Cases to review',
      '',
      '| Public case | Before · ' + r.before.id + ' | Candidate · ' + r.after.id + ' | Reproduce |',
      '| --- | --- | --- | --- |',
      ...r.exceptions.map(
        (x) =>
          '| ' +
          x.id +
          ' | ' +
          x.before.detail +
          ' | ' +
          x.after.detail +
          ' | `node matrix.cjs --case ' +
          x.id +
          '` |',
      ),
      '',
      '## Review guidance',
      '',
      'Check that a multi-payment request keeps both payments or returns an explicit refusal. A partial target needs review before any wallet handoff. For memo refusals, compare sap-en-512 with sap-ru-512 and sap-en-511 to distinguish UTF-8 bytes from UTF-16 units.',
      '',
      'Reference checks use ' +
        m.versions[0] +
        ' and ' +
        m.versions[1] +
        '. Zingo address checks are simulated for public fixtures. Parser outputs only. No device, signatures or funds. PASS does not certify wallet safety or compatibility with every case.',
      '',
      ...[r.before, r.after].map(
        (b) =>
          '- [Zingo ' +
          b.tag +
          '](https://github.com/zingolabs/zingo-mobile/blob/' +
          builds[b.id].revision +
          '/app/uris/parseZcashURI.ts)',
      ),
      '',
    ]
    return lines.join('\n')
  }
  return { compare, command, markdown }
})()
if (typeof module !== 'undefined') module.exports = ReleaseGuard
