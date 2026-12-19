// Public Node and browser entry point. No wallet keys, RPC or telemetry.
const PrismSDK = (() => {
  const p = typeof module === 'undefined' ? Prism : require('./core.js')
  const sensitive = {
    email: /[\p{L}\d.!#$%&'*+/=?^_\x60{|}~-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/iu,
    phone: /(?:^|[^\p{L}\d])(?:\+?\d[ ()\u00a0.-]*){8,15}\d(?!\d)/u,
    invisible: /[\u200b-\u200f\u2060\ufeff]/u,
  }
  function input(uri) {
    if (typeof uri !== 'string' || uri.length > 4096) throw Error('Expected a bounded ZIP 321 string.')
    return p.verified(uri)
  }
  function createRequest({ address, amount, memo = '', label = '', message = '' }) {
    if (
      ![address, amount, memo, label, message].every((s) => typeof s === 'string' && s.length <= 4096)
    )
      throw Error('Use strings for request fields.')
    return p.build(address, amount, memo, label, message).uri
  }
  function verifyPayment({ expected, received }) {
    return p.report(input(expected), input(received))
  }
  // Return classifications only. Never return a matched value.
  function privacyScan(uri) {
    const findings = []
    for (const pay of input(uri).payments) {
      const add = (kind, field) => findings.push({ index: pay.index, kind, field })
      if (pay.type === 'Transparent') add('public', 'address')
      else {
        add('shielded', 'address')
        if (pay.receivers.includes('Transparent')) add('fallback', 'address')
      }
      for (const field of ['memo', 'label', 'message']) {
        if (!pay[field]) continue
        add('visible', field)
        for (const [name, re] of Object.entries(sensitive)) if (re.test(pay[field])) add(name, field)
      }
    }
    return findings
  }
  return { createRequest, verifyPayment, privacyScan }
})()
if (typeof module !== 'undefined') module.exports = PrismSDK
