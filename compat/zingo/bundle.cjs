const fs = require('node:fs')
const path = require('node:path')
const local = (f) => path.resolve(__dirname, f)
const result = require('esbuild').buildSync({
  absWorkingDir: __dirname,
  entryPoints: ['browser.ts'],
  alias: { '@app/AppState': './state.ts', '@app/utils': './bridge.ts' },
  bundle: true,
  platform: 'browser',
  format: 'iife',
  globalName: 'ZingoLab',
  footer: { js: "if(typeof module!=='undefined') module.exports=ZingoLab;" },
  write: false,
  minify: true,
  legalComments: 'none',
  charset: 'ascii',
  target: 'es2020',
})
const files = [
  ['../../vendor/zingo.js', result.outputFiles[0].text],
  [
    '../../vendor/ZINGO-NOTICES.txt',
    [
      'LICENSE',
      'node_modules/js-base64/LICENSE.md',
      'node_modules/url-parse/LICENSE',
      'node_modules/querystringify/LICENSE',
      'node_modules/requires-port/LICENSE',
    ]
      .map(
        (f) =>
          (f === 'LICENSE' ? 'Zingo Mobile' : f.split('/')[1]) +
          '\n' +
          fs.readFileSync(local(f), 'utf8').replace(/\r\n/g, '\n').trim(),
      )
      .join('\n\n') + '\n',
  ],
]
for (const [file, text] of files) {
  if (process.argv.includes('--check'))
    require('node:assert/strict').ok(fs.readFileSync(local(file), 'utf8') === text, 'Rebuild ' + file)
  else fs.writeFileSync(local(file), text)
}
