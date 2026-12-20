'use strict'
const pages = {
  home: 'homeTab',
  guard: 'guardTab',
  lab: 'labTab',
  inspector: 'qrTab',
  wallet: 'walletTab',
  docs: 'docsTab',
}
function navigate(page) {
  if ($('camera').open) closeCamera()
  for (const [name, tab] of Object.entries(pages)) {
    $(name).hidden = name !== page
    $(tab).setAttribute('aria-pressed', String(name === page))
  }
  window.scrollTo(0, 0)
}
for (const [page, id] of Object.entries(pages)) $(id).onclick = () => navigate(page)
for (const button of document.querySelectorAll('[data-page]'))
  button.onclick = () => navigate(button.dataset.page)
$('theme').onclick = () => {
  const dark = document.documentElement.classList.toggle('dark')
  $('theme').setAttribute('aria-pressed', String(dark))
  text('theme', dark ? '☀' : '☾')
}
let sample = 'split'
const example = Prism.build(Prism.example, '0.05', '', '', '')
function story(key) {
  sample = key
  const uri =
    key === 'match'
      ? example.uri
      : key === 'split'
        ? splitURI(example)
        : example.uri + '&address.1=' + Prism.transparent + '&amount.1=0.01'
  flow($('homeFlow'), example, Prism.verified(uri))
  for (const b of document.querySelectorAll('[data-sample]'))
    b.setAttribute('aria-pressed', String(b.dataset.sample === key))
  text('trySplit', key === 'split' ? 'Inspect this split →' : 'Inspect example →')
}
for (const b of document.querySelectorAll('[data-sample]')) b.onclick = () => story(b.dataset.sample)
const draftFields = ['addr', 'amount', 'memo', 'label', 'message', 'candidate']
let savedDraft
$('clear').onclick = () => {
  savedDraft = null
  $('restore').hidden = true
  reset(false)
}
function demoDraft(pii) {
  if (!savedDraft) savedDraft = draftFields.map((id) => $(id).value)
  $('restore').hidden = false
  navigate('inspector')
  mode(false)
  candidate('')
  $('addr').value = Prism.example
  $('amount').value = '0.05'
  $('memo').value = pii ? 'Receipt for demo@example.org' : ''
  $('label').value = $('message').value = ''
  const key = sample
  update(() => {
    if (!pii) {
      if (key === 'extra') {
        mode(true)
        candidate(example.uri + '&address.1=' + Prism.transparent + '&amount.1=0.01')
      } else scenario(key === 'match' ? 'same' : key)
    }
  })
}
$('restore').onclick = () => {
  draftFields.forEach((id, i) => ($(id).value = savedDraft[i]))
  savedDraft = null
  $('restore').hidden = true
  mode(!!$('candidate').value)
  update()
}
$('trySplit').onclick = () => demoDraft(false)
$('piiDemo').onclick = () => demoDraft(true)

// Camera frames stay in a detached canvas. Invalidate late permission grants.
let generation = 0,
  frame,
  scanLab
const stream = $('stream')
function stopTracks(feed) {
  feed?.getTracks().forEach((t) => t.stop())
}
function releaseCamera() {
  ++generation
  cancelAnimationFrame(frame)
  stopTracks(stream.srcObject)
  stream.srcObject = null
}
function closeCamera() {
  releaseCamera()
  if ($('camera').open) {
    revision++
    $('camera').close()
  }
}
function acceptScan(uri) {
  const lab = scanLab
  closeCamera()
  if (lab) {
    navigate('lab')
    $('manual').value = uri
    selectCase(-1, true)
  } else {
    mode(true)
    candidate(uri)
  }
}
async function scan(lab) {
  if (!lab && !original) return
  scanLab = lab
  revision++
  const token = ++generation
  $('camera').showModal()
  text('camStatus', 'Allow camera access to scan locally.')
  try {
    const feed = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    })
    if (token !== generation) {
      stopTracks(feed)
      return
    }
    stream.srcObject = feed
    await stream.play()
    if (token !== generation) return
    const tmp = document.createElement('canvas'),
      ctx = tmp.getContext('2d', { willReadFrequently: true })
    let last = -Infinity
    text('camStatus', 'Center one QR code in the frame.')
    function tick(now) {
      if (generation !== token) return
      if (now - last > 220 && stream.readyState >= 2 && stream.videoWidth) {
        last = now
        const scale = Math.min(1, 1024 / Math.max(stream.videoWidth, stream.videoHeight))
        const w = (tmp.width = Math.round(stream.videoWidth * scale)),
          h = (tmp.height = Math.round(stream.videoHeight * scale))
        ctx.drawImage(stream, 0, 0, w, h)
        let uri
        try {
          uri = Prism.read(ctx.getImageData(0, 0, w, h))
        } catch {}
        if (uri) {
          acceptScan(uri)
          return
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  } catch {
    if (token !== generation) return
    releaseCamera()
    text('camStatus', 'Camera unavailable. Choose a QR image instead.')
  }
}
$('scan').onclick = () => scan(false)
$('tryCamera').onclick = $('labScan').onclick = () => scan(true)
$('stop').onclick = closeCamera
$('camera').oncancel = closeCamera
window.addEventListener('pagehide', closeCamera)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) closeCamera()
})
$('pick').onclick = () => {
  releaseCamera()
  $('cameraFile').value = ''
  $('cameraFile').click()
}
$('cameraFile').onchange = () => {
  const file = $('cameraFile').files[0]
  if (!file) return
  $('cameraFile').value = ''
  if (!scanLab) {
    closeCamera()
    mode(true)
  }
  load(file, scanLab)
}

const fixtures = Suite.cases.filter((c) => c.expected === 'agree')
const wallets = ['Zingo Mobile', 'Zodl Android', 'Zodl iOS', 'Unstoppable']
const labels = { match: 'Match', diff: 'Mismatch', refused: 'Rejected' }
const evidence = [
  [
    'Zingo Mobile 3.1.1',
    'Parser · simulated address check',
    'https://github.com/zingolabs/zingo-mobile/blob/fc860c3e269716f7a8a06db39e3a35a95b71d68a/app/uris/parseZcashURI.ts',
    ['match', 'refused', 'match', 'refused', 'refused', 'match'],
  ],
  [
    'Zodl Android 3.22.0',
    'Release notes',
    'https://github.com/zodl-inc/zodl-android/blob/6827db946197a4ba8e9a475c5a8602dd13894bca/CHANGELOG.md',
    [null, 'refused', null, 'refused', null, null],
  ],
  [
    'Zodl iOS 3.7.2',
    'Release notes',
    'https://github.com/zodl-inc/zodl-ios/blob/1a5922ae65fef434c1a575e5b8c4eac542006ce9/CHANGELOG.md',
    [null, 'refused', null, 'refused', null, null],
  ],
  ['Unstoppable', 'Untested', null, []],
]
let observations = []
function viewCase(id) {
  navigate('lab')
  selectCase(id - 1, true)
}
function renderWallet() {
  const matrix = $('matrix')
  matrix.replaceChildren()
  const head = matrix.createTHead().insertRow()
  element(head, 'th', 'Fixture')
  for (const [name, type, url] of evidence) {
    const cell = element(head, 'th', '')
    if (url) {
      const a = element(cell, 'a', name + ' ↗')
      a.href = url
      a.rel = 'noopener noreferrer'
      a.target = '_blank'
    } else element(cell, 'span', name)
    element(cell, 'small', type)
  }
  const body = matrix.createTBody()
  const sel = $('fixture'),
    previous = sel.value
  sel.replaceChildren()
  fixtures.forEach(({ id, name }, i) => {
    const row = body.insertRow()
    const label = String(id).padStart(2, '0') + ' · ' + tr(name)
    element(sel, 'option', label).value = id
    element(element(row, 'th', ''), 'button', label).onclick = () => viewCase(id)
    evidence.forEach(([, , , values]) => {
      const value = values[i]
      element(row, 'td', labels[value] || '—', value || '')
    })
  })
  if (previous) sel.value = previous
  text(
    'sources',
    'Zingo rejected two multi-payment links and the 512-byte memo. Zodl entries reflect its multi-payment rule.',
  )
  const box = $('observations')
  box.replaceChildren()
  observations.forEach((r, i) => {
    const row = element(box, 'div', '', 'row')
    const description = element(row, 'span', '')
    description.textContent = [r.date, r.wallet, r.build, '#' + r.id, tr(labels[r.outcome])].join(' · ')
    element(row, 'button', 'Remove').onclick = () => {
      observations.splice(i, 1)
      renderWallet()
    }
  })
}
for (const name of wallets) element($('walletName'), 'option', name).value = name
$('viewFixture').onclick = () => viewCase(Number($('fixture').value))
function validateRow(r) {
  if (
    !r ||
    !wallets.includes(r.wallet) ||
    typeof r.build !== 'string' ||
    !/^([\p{L}\d ._+()·/-]{1,48})$/u.test(r.build) ||
    !r.build.trim() ||
    !fixtures.some((f) => f.id === r.id) ||
    typeof r.outcome !== 'string' ||
    !Object.hasOwn(labels, r.outcome) ||
    typeof r.date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
    new Date(r.date).toISOString().slice(0, 10) !== r.date
  )
    throw Error()
  const { wallet, build, id, outcome, date } = r
  return { wallet, build, id, outcome, date }
}
function addRows(rows) {
  if (!Array.isArray(rows) || observations.length + rows.length > 100) throw Error()
  const next = rows.map(validateRow)
  observations.push(...next)
  renderWallet()
  text('dbStatus', 'Saved in this tab.')
}
$('record').onclick = () => {
  try {
    addRows([
      {
        wallet: $('walletName').value,
        build: $('build').value.trim(),
        id: Number($('fixture').value),
        outcome: $('observed').value,
        date: new Date().toISOString().slice(0, 10),
      },
    ])
  } catch {
    text('dbStatus', 'Enter version and OS. Limit 100 rows.')
  }
}
$('clearRows').onclick = () => {
  observations = []
  renderWallet()
  text('dbStatus', '')
}
$('exportWallet').onclick = () =>
  download(
    'prism-observations.json',
    'data:application/json;charset=utf-8,' +
      encodeURIComponent(JSON.stringify({ profile: 'prism-wallet-v4', observations }, null, 2)),
  )
$('importBtn').onclick = () => $('importWallet').click()
$('importWallet').onchange = async () => {
  const file = $('importWallet').files[0]
  if (!file) return
  $('importWallet').value = ''
  try {
    if (file.size > 65536) throw Error()
    const data = JSON.parse(await file.text())
    if (data.profile !== 'prism-wallet-v4') throw Error()
    addRows(data.observations)
  } catch {
    text('dbStatus', 'Invalid file or too many rows.')
  }
}

$('snippet').textContent = [
  "import {createRequest, verifyPayment, privacyScan} from '@prism/zcash'",
  "const address = '" + Prism.example + "'",
  "const expected = createRequest({address, amount:'0.05'})",
  "const received = createRequest({address, amount:'0.04'}) +",
  "  '&address.1=" + Prism.transparent + "&amount.1=0.01'",
  'console.log(verifyPayment({expected, received}), privacyScan(received))',
].join('\n')
$('runCode').onclick = () => {
  const received = splitURI(example)
  text(
    'sdkResult',
    JSON.stringify(
      [PrismSDK.verifyPayment({ expected: example.uri, received }), PrismSDK.privacyScan(received)],
      null,
      2,
    ),
  )
}
$('copyCode').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('snippet').textContent)
    text('copyCode', 'Copied ✓')
  } catch {
    const range = document.createRange()
    range.selectNodeContents($('snippet'))
    getSelection().removeAllRanges()
    getSelection().addRange(range)
  }
}
$('lang').onchange = () => {
  setLanguage($('lang').value)
  if (original) text('status', '✓ Rust and Prism agree · QR readback exact')
  text('copy', 'Copy link')
  text('runSuite', 'Run suite ↻')
  text('copyCode', 'Copy example')
  runSuite()
  reference()
  privacy($('privacy'), original)
  compare()
  renderWallet()
  story(sample)
  Bench.refresh()
  GuardView.refresh()
}
story(sample)
renderWallet()
navigate('home')
