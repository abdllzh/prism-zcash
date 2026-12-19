'use strict'
const $ = (id) => document.getElementById(id)
const text = (id, value) => {
  $(id).textContent = tr(value)
}
const canvas = document.querySelector('#preview canvas')
let original,
  timer,
  revision = 0,
  lastReport
function element(parent, tag, value, css = '') {
  const node = document.createElement(tag)
  node.className = css
  node.textContent = tr(value)
  parent.append(node)
  return node
}
function describe(parent, p) {
  element(parent, 'div', p.address, 'address')
  for (const key of ['memo', 'label', 'message']) {
    if (p[key]) element(parent, 'pre', tr(key) + '  ' + JSON.stringify(p[key]))
  }
}
function reference() {
  const box = $('reference')
  box.replaceChildren()
  if (!original) return
  const p = original.payments[0]
  element(box, 'strong', tr('Your draft') + ' · ' + Prism.format(p.units) + ' TAZ · ' + p.type)
  describe(box, p)
}
function update(after) {
  original = null
  privacy($('privacy'), null)
  revision++
  clearTimeout(timer)
  canvas.hidden = true
  canvas.width = 0
  $('scan').disabled =
    $('save').disabled =
    $('copy').disabled =
    $('demo').disabled =
    $('inspect').disabled =
      true
  text('copy', 'Copy link')
  text('uri', '')
  text('units', '')
  text('type', '')
  text('pools', '')
  text('badge', 'Draft')
  text('count', Prism.bytes($('memo').value).length + ' / 512 bytes')
  $('status').className = 'error'
  reference()
  compare()
  try {
    const request = Prism.build(
      ...['addr', 'amount', 'memo', 'label', 'message'].map((id) => $(id).value),
    )
    text('units', request.total.toLocaleString('en-US') + ' zatoshis')
    const type = request.payments[0].type
    text(
      'type',
      type === 'Transparent'
        ? 'Transparent · public address'
        : type === 'Unified'
          ? 'Unified · ZIP 316'
          : 'Sapling · shielded',
    )
    if (type === 'Unified') text('pools', 'Receivers · ' + request.payments[0].receivers.join(' / '))
    if (type === 'Transparent') text('count', 'Unavailable for transparent addresses')
    text('status', 'Checking QR…')
    timer = setTimeout(() => {
      try {
        const { data, width, height } = Prism.render(request.uri)
        canvas.width = width
        canvas.height = height
        canvas.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0)
        canvas.hidden = false
        original = request
        privacy($('privacy'), request)
        text('badge', Prism.format(request.total) + ' TAZ')
        text('uri', request.uri)
        $('status').className = ''
        text('status', '✓ Rust and Prism agree · QR readback exact')
        $('scan').disabled =
          $('save').disabled =
          $('copy').disabled =
          $('demo').disabled =
          $('inspect').disabled =
            false
        reference()
        compare()
        if (typeof after === 'function') after()
      } catch (e) {
        text('status', e.message || 'Unable to encode QR. Try a shorter label or message.')
      }
    }, 110)
  } catch (e) {
    text('status', e.message)
  }
}
function compare(error) {
  lastReport = null
  $('export').disabled = true
  $('result').className = ''
  $('summary').replaceChildren()
  $('details').replaceChildren()
  $('actualFlow').replaceChildren()
  privacy($('scanPrivacy'), null)
  try {
    if (error) throw error
    if (!original || !$('candidate').value) {
      text('result', 'Ready to compare')
      text(
        'summary',
        'Choose a single QR image or paste its link. Prism checks each payment against your draft.',
      )
      return
    }
    const got = Prism.verified($('candidate').value)
    const report = Prism.report(original, got)
    flow($('actualFlow'), original, got)
    privacy($('scanPrivacy'), got)
    const delta = got.total - original.total
    const extra = report.changes.filter((c) => c.field === 'added').length
    $('result').className = report.ok ? 'good' : 'bad'
    text(
      'result',
      report.ok
        ? report.moves.length
          ? 'Same payments · new indices'
          : 'All payment fields match'
        : extra
          ? extra + ' extra payment' + (extra === 1 ? '' : 's') + ' detected'
          : 'Payment fields differ',
    )
    const summary = $('summary')
    const diff = delta > 0n ? '+' + Prism.format(delta) : Prism.format(delta)
    element(
      summary,
      'b',
      tr('Total') +
        '  ' +
        Prism.format(original.total) +
        ' → ' +
        Prism.format(got.total) +
        ' TAZ  (' +
        diff +
        ')',
    )
    if (report.moves.length)
      element(
        summary,
        'p',
        'Reindexed ' +
          report.moves.map((m) => '#' + m.from + ' → #' + m.to).join(', ') +
          '. Matching uses each payment once.',
      )
    if (report.transparentCount)
      element(summary, 'p', 'Transparent recipients expose their addresses and amounts on chain.')
    if (got.payments.length > 1)
      element(summary, 'p', 'Check all outputs. Some wallets may process only the first.')
    const expected = original.payments[0]
    for (const p of got.payments) {
      const article = element($('details'), 'article', '')
      const row = element(article, 'div', '', 'row')
      element(row, 'b', '#' + p.index + ' · ' + p.type)
      element(row, 'b', Prism.format(p.units) + ' TAZ')
      const changes = report.changes.filter((c) => c.index === p.index)
      if (!changes.length) element(article, 'div', '✓ Matches draft')
      for (const { field } of changes) {
        if (field === 'added') element(article, 'div', 'Added payment', 'diff')
        else {
          const before =
            field === 'amount' ? Prism.format(expected.units) + ' TAZ' : JSON.stringify(expected[field])
          element(
            article,
            'div',
            tr('Changed') + ' ' + tr(field) + ' · ' + tr('expected') + ' ' + before,
            'diff',
          )
        }
      }
      if (p.type === 'Unified') element(article, 'p', 'Receivers · ' + p.receivers.join(' / '))
      describe(article, p)
    }
    if (report.changes.some((c) => c.field === 'removed'))
      element($('details'), 'p', 'Original payment #0 is absent.', 'diff')
    lastReport = report
    $('export').disabled = false
  } catch (e) {
    $('result').className = 'bad'
    text('result', 'Cannot verify this request')
    text('summary', e.message)
  }
}
function mode(inspect) {
  if (!inspect) revision++
  $('editor').hidden = $('preview').hidden = inspect
  $('compare').hidden = $('audit').hidden = !inspect
  $('inspect').setAttribute('aria-pressed', String(inspect))
  $('compose').setAttribute('aria-pressed', String(!inspect))
  compare()
}
function candidate(value, error) {
  revision++
  $('upload').value = ''
  $('candidate').value = value
  compare(error)
}
function scenario(key) {
  if (!original) return
  mode(true)
  const p = original.payments[0]
  let uri = original.uri
  if (key === 'split') {
    try {
      uri = splitURI(original)
    } catch (e) {
      candidate('', e)
      return
    }
  }
  if (key === 'reindex')
    uri =
      'zcash:?address.7=' + p.address + '&' + uri.split('?')[1].replace(/(^|&)([a-z]+)=/g, '$1$2.7=')
  if (key === 'change') uri = uri.replace(/\?amount=[0-9.]+/, '?amount=' + Prism.format(p.units + 1n))
  if (key === 'extra') uri += '&address.1=' + Prism.transparent + '&amount.1=0.05'
  candidate(uri)
  if (matchMedia('(max-width:830px)').matches) $('audit').scrollIntoView({ block: 'start' })
}
$('inspect').onclick = () => mode(true)
$('compose').onclick = () => mode(false)
$('demo').onclick = () => scenario('extra')
for (const id of ['same', 'change', 'extra', 'reindex', 'split']) $(id).onclick = () => scenario(id)
$('reset').onclick = () => candidate('')
$('candidate').oninput = () => {
  revision++
  $('upload').value = ''
  compare()
}
$('editor').oninput = update
$('guide').onclick = () => $('help').showModal()
$('close').onclick = () => $('help').close()

// Ignore an older decode if the operator edits the draft or replaces the file.
async function load(file, lab = false) {
  if (!file) return
  if (!lab) candidate('')
  else text('camStatus', 'Reading QR…')
  const current = revision
  let image
  try {
    if (file.size > 5000000 || !['image/png', 'image/jpeg'].includes(file.type))
      throw Error('Choose a PNG or JPEG up to 5 MB.')
    if (!lab) text('result', 'Reading QR…')
    image = await createImageBitmap(file)
    if (current !== revision) return
    const { width, height } = image
    if (width * height > 8000000) throw Error('Choose an image up to 8 megapixels.')
    const tmp = document.createElement('canvas')
    tmp.width = width
    tmp.height = height
    const ctx = tmp.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(image, 0, 0)
    const uri = Prism.read(ctx.getImageData(0, 0, width, height))
    if (lab) acceptScan(uri)
    else candidate(uri)
  } catch (e) {
    if (current === revision) {
      if (lab) text('camStatus', e.message)
      else candidate('', e)
    }
  } finally {
    image?.close()
  }
}
$('upload').onchange = () => load($('upload').files[0])
$('drop').ondragover = (e) => {
  e.preventDefault()
  $('drop').classList.add('over')
}
$('drop').ondragleave = () => $('drop').classList.remove('over')
$('drop').ondrop = (e) => {
  e.preventDefault()
  $('drop').classList.remove('over')
  if (e.dataTransfer.files.length !== 1) return candidate('', Error('Drop exactly one file.'))
  load(e.dataTransfer.files[0])
}
$('copy').onclick = async () => {
  const request = original
  try {
    await navigator.clipboard.writeText(request.uri)
    if (original === request) text('copy', 'Copied ✓')
  } catch {
    if (original !== request) return
    const range = document.createRange()
    range.selectNodeContents($('uri'))
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    text('copy', 'Press Ctrl/Cmd+C')
  }
}
function download(name, href) {
  const a = document.createElement('a')
  a.download = name
  a.href = href
  a.click()
}
$('save').onclick = () => download('prism-testnet.png', canvas.toDataURL())
$('export').onclick = () =>
  download(
    'prism-report.json',
    'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(lastReport, null, 2)),
  )
function reset(sample) {
  $('addr').value = sample ? Prism.example : ''
  $('amount').value = sample ? '0.025' : ''
  $('memo').value = sample ? 'Workshop pass #42' : ''
  $('label').value = $('message').value = ''
  $('more').open = false
  candidate('')
  update()
}
$('clear').onclick = () => reset(false)
$('unified').onclick = () => {
  $('addr').value = Suite.unified
  update()
}
$('sample').onclick = () => reset(true)
reset(true)
