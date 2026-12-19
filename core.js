// A deliberately bounded ZIP 321 testnet profile. No payment or wallet APIs.
const Prism = (() => {
  'use strict'
  const {
    bech32,
    base64urlnopad: b64,
    createBase58check,
    sha256,
    qr,
    scan,
  } = typeof module === 'undefined' ? Lib : require('./vendor/lib.js')
  const rust = typeof module === 'undefined' ? Reference : require('./reference.js')
  const base58 = createBase58check(sha256)
  // Public examples from ZIP 321.
  const example =
    'ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez'
  const transparent = 'tmEZhbWHTpdKMw5it8YDspUXSMGQyFwovpU'
  const bytes = (text) => new TextEncoder().encode(text)
  const decode = (data) => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data)
  const coin = 100000000n
  const maximum = 21000000n * coin
  function check(ok, reason) {
    if (!ok) throw Error(reason)
  }
  function format(units) {
    if (units < 0n) return '-' + format(-units)
    const fraction = (units % coin).toString().padStart(8, '0').replace(/0+$/, '')
    return String(units / coin) + (fraction ? '.' + fraction : '')
  }
  function amountUnits(amount) {
    check(
      /^\d{1,16}(?:\.\d{1,8})?$/.test(amount),
      'Use a decimal amount with up to eight fractional digits.',
    )
    const [whole, fraction = ''] = amount.split('.')
    const units = BigInt(whole) * coin + BigInt(fraction.padEnd(8, '0'))
    check(units > 0n && units <= maximum, 'Enter more than zero and at most 21 million TAZ.')
    return units
  }
  function typeOf(address) {
    if (address?.startsWith('utest1')) {
      const info = rust.address(address)
      check(
        info && info.canMemo && info.receivers.some((r) => r === 'Orchard' || r === 'Sapling'),
        'Expected a canonical testnet Unified Address with a recognized shielded receiver.',
      )
      return 'Unified'
    }
    check(address && address.length <= 100, 'Missing or unsupported address. Use a testnet recipient.')
    if (address.startsWith('ztestsapling1')) {
      try {
        const { prefix, words } = bech32.decode(address, 100)
        check(prefix === 'ztestsapling' && bech32.fromWords(words).length === 43)
      } catch {
        throw Error('Invalid Sapling length, encoding or checksum.')
      }
      return 'Sapling'
    }
    if (/^t[m2]/.test(address)) {
      try {
        const data = base58.decode(address)
        const version = data[0] * 256 + data[1]
        check(data.length === 22 && [0x1d25, 0x1cba].includes(version))
      } catch {
        throw Error('Invalid testnet transparent address or checksum.')
      }
      return 'Transparent'
    }
    throw Error('Use a testnet Unified (utest1), Sapling, tm or t2 address.')
  }
  function safeText(value) {
    check(
      decode(bytes(value)) === value && !/[\u0000\r\u202a-\u202e\u2066-\u2069]/u.test(value),
      'Remove unsupported control characters or malformed text.',
    )
    return value
  }
  function walletText(value) {
    check(
      /^(?:[A-Za-z0-9._~!$'()*+,;:@-]|%[0-9a-fA-F]{2})*$/.test(value),
      'Invalid label or message encoding.',
    )
    let text
    try {
      text = decodeURIComponent(value)
    } catch {
      throw Error('Invalid UTF-8 in label or message.')
    }
    return safeText(text)
  }
  function payment(index, fields) {
    const { address, amount, memo, label = '', message = '' } = fields
    const type = typeOf(address)
    check(
      memo === undefined || type !== 'Transparent',
      'Transparent addresses cannot carry a memo, even an empty one.',
    )
    let text
    try {
      const data = b64.decode(memo || '')
      check(b64.encode(data) === (memo || ''))
      text = decode(data)
    } catch {
      throw Error('Memo must be unpadded Base64URL containing UTF-8 text.')
    }
    check(bytes(text).length <= 512, 'Memo exceeds 512 UTF-8 bytes.')
    return {
      index,
      address,
      type,
      receivers: type === 'Unified' ? rust.address(address).receivers : [type],
      units: amountUnits(amount),
      memo: safeText(text),
      label: walletText(label),
      message: walletText(message),
    }
  }
  // The empty suffix and the URI path refer to payment zero. Other indices can be sparse.
  function parse(uri) {
    check(uri.length <= 4096, 'Link exceeds the 4,096 character inspection limit.')
    const match = /^zcash:([a-zA-Z0-9]*)\?([^?\s]+)$/.exec(uri)
    check(match, 'Expected a zcash: payment link with an amount.')
    const groups = new Map()
    function add(index, key, value) {
      if (!groups.has(index)) groups.set(index, Object.create(null))
      const group = groups.get(index)
      check(!Object.hasOwn(group, key), 'Duplicate ' + key + ' for payment #' + index + '.')
      group[key] = value
    }
    if (match[1]) add(0, 'address', match[1])
    for (const pair of match[2].split('&')) {
      const field = /^(address|amount|memo|message|label)(?:\.([1-9]\d{0,3}))?=([^=]*)$/.exec(pair)
      check(field, 'Unsupported parameter, invalid index or padded value. Check the link.')
      add(Number(field[2] || 0), field[1], field[3])
    }
    const payments = Array.from(groups, ([i, g]) => {
      try {
        return payment(i, g)
      } catch (e) {
        throw Error('Payment #' + i + ' · ' + e.message)
      }
    }).sort((a, b) => a.index - b.index)
    const total = payments.reduce((sum, p) => sum + p.units, 0n)
    check(total <= maximum, 'Combined amount exceeds 21 million TAZ.')
    return { uri, payments, total }
  }
  function build(address, amount, memo = '', label = '', message = '') {
    check(/^[A-Za-z0-9]+$/.test(address), 'Enter a testnet address without spaces or parameters.')
    amountUnits(amount)
    check(bytes(memo).length <= 512, 'Memo exceeds 512 UTF-8 bytes.')
    const uri =
      'zcash:' +
      address +
      '?amount=' +
      amount +
      (memo ? '&memo=' + b64.encode(bytes(safeText(memo))) : '') +
      (label ? '&label=' + encodeURIComponent(safeText(label)) : '') +
      (message ? '&message=' + encodeURIComponent(safeText(message)) : '')
    return verified(uri)
  }

  // The Rust parser accepts a wider range of requests than the checkout policy.
  // Compare individual decoded fields, including raw memo bytes, before issuing a pass.
  function inspect(uri) {
    let request, reason
    try {
      request = parse(uri)
    } catch (e) {
      reason = e.message
    }
    const decoded = rust.parse(uri)
    const agrees =
      !!request &&
      !!decoded &&
      decoded.length === request.payments.length &&
      decoded.every((r, i) => {
        const p = request.payments[i]
        const memo = bytes(p.memo)
        return (
          ['index', 'address', 'units', 'label', 'message'].every((key) => r[key] === p[key]) &&
          r.memo.length === memo.length &&
          r.memo.every((byte, j) => memo[j] === byte)
        )
      })
    const verdict = agrees ? 'agree' : request ? 'review' : decoded ? 'policy' : 'reject'
    return { request, decoded, reason, verdict }
  }
  function verified(uri) {
    const result = inspect(uri)
    check(
      result.verdict === 'agree',
      result.reason || 'Rust and Prism could not confirm the same payment fields.',
    )
    return result.request
  }
  // Treat outputs as a multiset. Consume each exact match once before comparing
  // modified fields. Index changes alone never imply an added payment.
  function report(expected, actual) {
    const fields = ['address', 'units', 'memo', 'label', 'message']
    const left = new Set(expected.payments)
    const right = new Set(actual.payments)
    const moves = [],
      changes = []
    const equal = (a, b) => fields.every((key) => a[key] === b[key])
    function pair(predicate, compare = false) {
      for (const b of right) {
        const a = Array.from(left).find((a) => predicate(a, b))
        if (!a) continue
        left.delete(a)
        right.delete(b)
        if (a.index !== b.index) moves.push({ from: a.index, to: b.index })
        if (compare)
          for (const key of fields) {
            if (a[key] !== b[key])
              changes.push({ index: b.index, field: key === 'units' ? 'amount' : key })
          }
      }
    }
    pair((a, b) => a.index === b.index && equal(a, b))
    pair(equal)
    pair((a, b) => a.address === b.address && a.index === b.index, true)
    pair((a, b) => a.address === b.address, true)
    pair((a, b) => a.index === b.index, true)
    pair(() => true, true)
    for (const p of left) changes.push({ index: p.index, field: 'removed' })
    for (const p of right) changes.push({ index: p.index, field: 'added' })
    return {
      ok: changes.length === 0,
      network: 'testnet',
      expectedCount: expected.payments.length,
      actualCount: actual.payments.length,
      transparentCount: actual.payments.filter((p) => p.type === 'Transparent').length,
      moves,
      changes,
    }
  }
  function read({ data, width, height }) {
    const result = scan(data, width, height)
    check(result, 'No readable QR code. Try a sharper image with a white margin.')
    check(
      result.binaryData.every((n) => n >= 33 && n <= 126) &&
        result.binaryData.length === result.data.length,
      'QR must contain a single ASCII payment URI.',
    )
    return result.data
  }
  // Integer module scale plus four quiet modules on each side.
  function render(uri) {
    const code = qr(0, 'M')
    code.addData(uri, 'Byte')
    code.make()
    const n = code.getModuleCount()
    const scale = Math.ceil(600 / (n + 8))
    const width = (n + 8) * scale
    const data = new Uint8ClampedArray(width * width * 4).fill(255)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (code.isDark(y, x)) {
          for (let i = 0; i < scale; i++)
            for (let j = 0; j < scale; j++) {
              const index = (((y + 4) * scale + i) * width + (x + 4) * scale + j) * 4
              data.set([17, 26, 36], index)
            }
        }
    const image = { data, width, height: width }
    check(read(image) === uri, 'QR readback failed. Try a shorter memo.')
    return image
  }
  return { example, transparent, build, parse, verified, inspect, bytes, format, report, render, read }
})()
if (typeof module !== 'undefined') module.exports = Prism
