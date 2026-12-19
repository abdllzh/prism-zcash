const { createRequest, verifyPayment, privacyScan } = PrismSDK
const expected = createRequest({ address: Prism.example, amount: '0.05' })
function preview(split) {
  const displayed = split
    ? createRequest({ address: Prism.example, amount: '0.04' }) +
      '&address.1=' +
      Prism.transparent +
      '&amount.1=0.01'
    : expected
  const { width, height, data } = Prism.render(displayed)
  const canvas = document.querySelector('#donation')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.putImageData(new ImageData(data, width, height), 0, 0)
  const received = Prism.read(ctx.getImageData(0, 0, width, height))
  const report = verifyPayment({ expected, received })
  const status = document.querySelector('#outcome')
  status.className = report.ok ? 'good' : 'bad'
  status.textContent = report.ok ? 'Matches the pledge' : 'Blocked · same total, different payments'
  document.querySelector('#change').textContent =
    report.changes.map((c) => '#' + c.index + ' ' + c.field).join(' · ') +
    '  ' +
    (privacyScan(received).some((f) => f.kind === 'public')
      ? 'Transparent payment found'
      : 'Shielded recipient')
}
document.querySelector('#valid').onclick = () => preview(false)
document.querySelector('#split').onclick = () => preview(true)
preview(false)
