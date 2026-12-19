// Export only public, predeclared requests that both parsers accept.
const fs = require('node:fs')
const path = require('node:path')
const png = require('../vendor/png.cjs')
const p = require('../core')
const suite = require('../suite')
const directory = path.join(__dirname, 'wallet-kit')
fs.mkdirSync(directory, { recursive: true })
const record = [
  '# Wallet preview worksheet',
  '',
  'Use testnet only. These QR codes are public fixtures. Never confirm or send a payment. If your build cannot use testnet, stop.',
  '',
  'Record your wallet name, version, OS and test date here. The checks below are blank for your own observations. No wallet results are implied.',
  '',
  'For each PNG, compare every previewed amount, address and memo with the corresponding text file. Count all recipients. If the app rejects the request, record what happened.',
  '',
  '| Fixture | Expected total (TAZ) | Payments | Wallet result | Observed differences |',
  '| --- | ---: | ---: | --- | --- |',
]
for (const item of suite.cases) {
  if (item.expected !== 'agree') continue
  const request = p.verified(item.uri)
  const id = 'case-' + String(item.id).padStart(2, '0')
  const image = p.render(request.uri)
  const encoded = png.write({ ...image, data: Buffer.from(image.data) })
  const decoded = png.read(encoded)
  if (p.read({ ...decoded, data: new Uint8ClampedArray(decoded.data) }) !== request.uri)
    throw Error('PNG verification failed')
  fs.writeFileSync(path.join(directory, id + '.png'), encoded)
  const lines = [item.name, 'Testnet only. Do not send.', request.uri]
  for (const output of request.payments) {
    lines.push(
      '',
      'Payment #' + output.index,
      output.address,
      p.format(output.units) + ' TAZ',
      'Receivers: ' + output.receivers.join(', '),
      'Memo: ' + JSON.stringify(output.memo),
      'Label: ' + JSON.stringify(output.label),
      'Message: ' + JSON.stringify(output.message),
    )
  }
  fs.writeFileSync(path.join(directory, id + '.txt'), lines.join('\n') + '\n')
  record.push(
    '| [' +
      item.name +
      '](' +
      id +
      '.png) · [fields](' +
      id +
      '.txt) | ' +
      p.format(request.total) +
      ' | ' +
      request.payments.length +
      ' | | |',
  )
}
fs.writeFileSync(path.join(directory, 'README.md'), record.join('\n') + '\n')
