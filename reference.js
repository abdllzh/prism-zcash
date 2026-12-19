// Synchronous length-prefixed ABI. Never let a Wasm-backed view survive a new call.
const Reference = (() => {
  const encoded = typeof module === 'undefined' ? rustModuleBytes : require('./vendor/rust.js')
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))
  const wasm = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
  function run(value, mode) {
    if (value.length > 4096) return null
    const input = new TextEncoder().encode(value)
    const offset = wasm.prepare(input.length)
    if (!offset) return null
    new Uint8Array(wasm.memory.buffer, offset, input.length).set(input)
    const size = wasm.evaluate(mode)
    if (!size) return null
    return new Uint8Array(wasm.memory.buffer, wasm.output_ptr(), size)
  }
  function pools(mask) {
    return ['Orchard', 'Sapling', 'Transparent'].filter((_, i) => mask & (1 << i))
  }
  function address(value) {
    const data = run(value, 1)
    return data ? { receivers: pools(data[0]), canMemo: !!(data[0] & 8) } : null
  }
  function parse(value) {
    const data = run(value, 0)
    if (!data) return null
    const view = new DataView(data.buffer, data.byteOffset, data.length)
    let offset = 0
    function integer() {
      const n = view.getUint32(offset, true)
      offset += 4
      return n
    }
    function raw() {
      const size = integer()
      offset += size
      if (offset > data.length) throw Error('Incomplete Rust result.')
      return data.subarray(offset - size, offset)
    }
    const string = () => new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw())
    const count = integer()
    const payments = []
    for (let i = 0; i < count; i++) {
      const index = integer()
      const value = view.getBigUint64(offset, true)
      offset += 8
      const receivers = pools(data[offset++])
      payments.push({
        index,
        units: value === 0xffffffffffffffffn ? null : value,
        receivers,
        address: string(),
        memo: raw().slice(),
        label: string(),
        message: string(),
      })
    }
    return payments
  }
  return { parse, address }
})()
if (typeof module !== 'undefined') module.exports = Reference
