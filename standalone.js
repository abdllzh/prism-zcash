// Generate one offline HTML file with content hashes for the inline resources.
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
function source(file) {
  return fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/\r\n/g, '\n')
}
function digest(text) {
  return "'sha256-" + createHash('sha256').update(text).digest('base64') + "'"
}
let html = source('index.html')
const scripts = []
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, name) => {
  const code = source(name)
  scripts.push(digest(code))
  return '<script>' + code + '</script>'
})
if (scripts.length !== 14) throw Error('Expected fourteen local scripts')
const styles = source('style.css')
html = html
  .replace(/<link rel="stylesheet" href="style.css"\s*\/?>/, () => '<style>' + styles + '</style>')
  .replace("script-src 'self'", 'script-src ' + scripts.join(' '))
  .replace("style-src 'self'", 'style-src ' + digest(styles))
const licenses = [
  'LICENSE',
  'vendor/base.LICENSE',
  'vendor/ZINGO-NOTICES.txt',
  'vendor/RUST-NOTICES.txt',
  'vendor/jsqr.LICENSE',
  'vendor/hashes.LICENSE',
  'vendor/qrcode.LICENSE',
  'examples/ZIP321.LICENSE',
]
const notice = licenses
  .map((file) => file + '\n' + source(file))
  .join('\n')
  .replaceAll('--', '- -')
process.stdout.write(html + '\n<!--\n' + notice + '\n-->\n')
