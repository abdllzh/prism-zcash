// Rebuild the two public test artifacts used by the CLI walkthrough.
const fs = require('node:fs')
const path = require('node:path')
const png = require('../vendor/png.cjs')
const p = require('../core')
const draft = p.build(p.example, '0.025', 'Workshop pass #42')
function save(name, content) {
  fs.writeFileSync(path.join(__dirname, name), content)
}
function image(uri) {
  const qr = p.render(uri)
  return png.write({ ...qr, data: Buffer.from(qr.data) })
}
save('expected.txt', draft.uri + '\n')
save('match.png', image(draft.uri))
save('extra.png', image(draft.uri + '&address.1=' + p.transparent + '&amount.1=0.05'))
