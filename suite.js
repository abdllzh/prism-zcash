// Public interoperability fixtures. Each expectation is declared before parsing.
// Keep real checkout data out of this built-in export.
const Suite = (() => {
  const p = typeof module === 'undefined' ? Prism : require('./core.js')
  const unified =
    'utest1nqaarlf8ehmtateefnysz3a6mxvtl39cgvtmj68ngj9266vtk7efr936qp67cz4aywuy4cqss3pfu870hxmkruhmrzgetw2jq7dle6lvzrgsrckh2ugw4fehsyd7j66sy67x84hylx5rjg47qnkzztwf9zvce9v6je7ngd6j8mjh44knm2kj7u6c67nv20dk6hkhsfugd5t7jqlkjfm'
  const a = p.example,
    t = p.transparent
  const single = 'zcash:' + a + '?amount='
  const cases = [
    [
      'Unified Address',
      'ZIP 316',
      'zcash:' + unified + '?amount=0.025&memo=V29ya3Nob3AgcGFzcyAjNDI',
      'agree',
      'This one address contains several receiver types. The wallet decides which compatible receiver to use.',
    ],
    [
      'Two recipients',
      'ZIP 321',
      'zcash:?address=' +
        t +
        '&amount=123.456&address.1=' +
        a +
        '&amount.1=0.789&memo.1=VGhpcyBpcyBhIHVuaWNvZGUgbWVtbyDinKjwn6aE8J-PhvCfjok',
      'agree',
      'The published example combines a transparent payment with a shielded payment and a Unicode memo. Check that both appear.',
    ],
    [
      'Amount left open',
      'Checkout policy',
      'zcash:' + a,
      'policy',
      'An open donation request leaves the price up to the sender. A fixed-price checkout needs an explicit amount.',
    ],
    [
      'Memo on transparent output',
      'ZIP 321',
      'zcash:' + t + '?amount=1&memo=SGk',
      'reject',
      'Transparent recipients cannot carry a Zcash memo. The whole request must be rejected.',
    ],
    [
      'One zatoshi',
      'Precision',
      single + '0.00000001',
      'agree',
      'The smallest unit must survive decoding without rounding to zero.',
    ],
    [
      'Duplicate amount',
      'ZIP 321',
      single + '1&amount=2',
      'reject',
      'Two amounts for the same payment index are ambiguous. Never choose one silently.',
    ],
    [
      'Sparse indices',
      'ZIP 321',
      'zcash:?amount.7=0.1&address.7=' + a + '&amount.21=0.02&address.21=' + t,
      'agree',
      'Payment numbers may have gaps. An implementation must find both transfers.',
    ],
    [
      'Optional extension',
      'Checkout policy',
      single + '1&campaign=student',
      'policy',
      'The Rust library accepts this optional field. Prism only clears fields it compares.',
    ],
    [
      '512-byte memo',
      'Boundary',
      single + '1&memo=' + btoa('a'.repeat(512)).replace(/=+$/, ''),
      'agree',
      'Exactly 512 UTF-8 bytes fit. Scan the QR to check support for a dense request.',
    ],
    [
      '513-byte memo',
      'Boundary',
      single + '1&memo=' + btoa('a'.repeat(513)),
      'reject',
      'One extra byte exceeds the shielded memo limit.',
    ],
    [
      'Unknown required field',
      'ZIP 321',
      single + '1&req-unknown=yes',
      'reject',
      'An unrecognized required field cannot be ignored.',
    ],
    [
      'Encoded wallet message',
      'ZIP 321',
      single + '1&memo=VGhpcyBpcyBhIHNpbXBsZSBtZW1vLg&message=Thank%20you%20for%20your%20purchase',
      'agree',
      'This published example contains separate memo and wallet message fields.',
    ],
  ].map(([name, group, uri, expected, why], i) => ({ id: i + 1, name, group, uri, expected, why }))
  function run() {
    return cases.map(({ id, name, uri, expected }) => {
      const { request, decoded, verdict } = p.inspect(uri)
      return {
        id,
        name,
        expected,
        verdict,
        prism: !!request,
        rust: !!decoded,
        pass: verdict === expected,
      }
    })
  }
  return { unified, cases, run }
})()
if (typeof module !== 'undefined') module.exports = Suite
