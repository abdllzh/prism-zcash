// Embed a precompiled, import-free Rust module. Works from file:// without fetching.
const fs = require('node:fs')
const binary = fs.readFileSync(
  process.argv[2] || 'reference/target/wasm32-unknown-unknown/release/prism_reference.wasm',
)
if (binary.includes('/Users/') || binary.includes('/home/') || binary.includes('\\Users\\'))
  throw Error('Rebuild with rustc --remap-path-prefix before distributing local paths.')
if (WebAssembly.Module.imports(new WebAssembly.Module(binary)).length)
  throw Error('Unexpected host import')
const body = 'const rustModuleBytes = "' + binary.toString('base64') + '"\n'
fs.writeFileSync(
  'vendor/rust.js',
  body + "if (typeof module !== 'undefined') module.exports = rustModuleBytes\n",
)
