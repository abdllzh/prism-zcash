'use strict'
// The published suite is immutable. A pasted request never enters its export.
let results,
  selected = 0,
  currentCase
const tags = { agree: 'Agree', policy: 'Policy', reject: 'Reject', review: 'Review' }
function switchView(lab) {
  navigate(lab ? 'lab' : 'inspector')
}
function runSuite() {
  results = Suite.run()
  text('totalPass', results.filter((row) => row.pass).length + ' / ' + results.length + ' passed')
  $('stats').replaceChildren()
  for (const [key, label] of [
    ['agree', 'Same fields'],
    ['policy', 'Policy differences'],
    ['reject', 'Both reject'],
    ['review', 'Needs review'],
  ]) {
    const count = results.filter((r) => r.verdict === key).length
    if (!count) continue
    const stat = element($('stats'), 'div', '', 'stat ' + key)
    element(stat, 'b', String(count))
    element(stat, 'span', label)
  }
  $('caseList').replaceChildren()
  results.forEach((row, i) => {
    const item = element($('caseList'), 'button', '')
    item.type = 'button'
    item.setAttribute('aria-pressed', String(i === selected))
    element(item, 'span', String(i + 1).padStart(2, '0'), 'caseIndex')
    element(item, 'span', row.name)
    element(
      item,
      'span',
      row.pass ? tags[row.verdict] : 'Failed',
      'chip ' + (row.pass ? row.verdict : 'review'),
    )
    item.onclick = () => selectCase(i, true)
  })
  selectCase(selected, false)
}
function selectCase(i, scroll) {
  selected = i
  const item = Suite.cases[i]
  $('paste').hidden = !!item
  $('caseInfo').hidden = !item
  $('custom').setAttribute('aria-pressed', String(!item))
  Array.from($('caseList').children).forEach((button, n) =>
    button.setAttribute('aria-pressed', String(n === i)),
  )
  text(
    'topic',
    item ? 'CASE ' + String(item.id).padStart(2, '0') + '   /   ' + item.group.toUpperCase() : '',
  )
  text('caseName', item?.name || '')
  $('rawLink').open = false
  inspectLink()
  if (scroll && matchMedia('(max-width:830px)').matches) $('panel').scrollIntoView({ block: 'start' })
  if (!item && scroll) $('manual').focus()
}
function inspectLink() {
  const item = Suite.cases[selected]
  const uri = item ? item.uri : $('manual').value
  currentCase = null
  privacy($('labPrivacy'), null)
  $('outputs').replaceChildren()
  $('enginePair').replaceChildren()
  $('rawLink').hidden = !uri || !item
  text('caseUri', item ? uri : '')
  $('actionsLab').hidden = true
  $('verdict').className = ''
  if (!uri) {
    text(
      'verdict',
      'Paste a testnet ZIP 321 request. Your link stays in this tab and is excluded from suite exports.',
    )
    return
  }
  const { request, decoded, reason, verdict } = Prism.inspect(uri)
  const title = {
    agree: 'Both parsers agree on all payment fields',
    policy: 'Rust accepts · checkout policy blocks',
    reject: 'Both parsers reject this link',
    review: 'Parser results differ · check manually',
  }
  $('verdict').className = verdict
  text('verdict', title[verdict])
  for (const [engine, ok] of [
    ['Prism · checkout', !!request],
    ['Rust · zip321 0.8.0', !!decoded],
  ]) {
    const column = element($('enginePair'), 'div', '')
    element(column, 'small', engine)
    element(column, 'b', ok ? '✓ Accepted' : '× Rejected', ok ? 'yes' : 'no')
  }
  const box = $('outputs')
  if (item) element(box, 'p', item.why)
  if (reason) element(box, 'p', reason, 'reason')
  if (verdict !== 'agree') return
  currentCase = request
  privacy($('labPrivacy'), request)
  const line = element(box, 'div', '', 'row total')
  element(line, 'b', request.payments.length + ' payment' + (request.payments.length === 1 ? '' : 's'))
  element(line, 'b', Prism.format(request.total) + ' TAZ')
  for (const p of request.payments) {
    const block = element(box, 'div', '', 'output')
    const head = element(block, 'div', '', 'row')
    element(head, 'b', '#' + p.index + ' · ' + p.type)
    element(head, 'span', p.units.toLocaleString('en-US') + ' zatoshis')
    if (p.type === 'Unified') {
      const badges = element(block, 'div', '', 'badges')
      p.receivers.forEach((name) =>
        element(badges, 'span', name, 'chip ' + (name === 'Transparent' ? 'policy' : 'agree')),
      )
    }
    describe(block, p)
  }
  $('actionsLab').hidden = false
  $('loadCase').hidden = request.payments.length !== 1 || request.payments[0].index !== 0
}
$('showQR').onclick = () => {
  const code = $('caseCode')
  code.hidden = true
  code.width = 0
  $('saveCase').disabled = true
  try {
    const { width, height, data } = Prism.render(currentCase.uri)
    code.width = width
    code.height = height
    code.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0)
    code.hidden = false
    $('saveCase').disabled = false
    text(
      'codeNote',
      'Exact QR readback · ' +
        currentCase.payments.length +
        ' payment(s) · ' +
        Prism.format(currentCase.total) +
        ' TAZ. ' +
        tr('Preview only. Do not send.'),
    )
  } catch (e) {
    text('codeNote', e.message || 'This link exceeds QR capacity.')
  }
  $('codeDialog').showModal()
}
$('closeQR').onclick = () => $('codeDialog').close()
$('saveCase').onclick = () => download('prism-case.png', $('caseCode').toDataURL())
$('loadCase').onclick = () => {
  const p = currentCase.payments[0]
  if (!p) return
  candidate('')
  $('addr').value = p.address
  $('amount').value = Prism.format(p.units)
  for (const key of ['memo', 'message', 'label']) $(key).value = p[key]
  $('more').open = !!(p.label || p.message)
  mode(false)
  update()
  switchView(false)
}
$('custom').onclick = () => selectCase(-1, true)
$('manual').oninput = inspectLink
$('wipe').onclick = () => {
  $('manual').value = ''
  inspectLink()
  $('manual').focus()
}
$('runSuite').onclick = () => {
  runSuite()
  text('runSuite', 'Ran just now ✓')
  setTimeout(() => text('runSuite', 'Run suite ↻'), 1800)
}
$('saveSuite').onclick = () =>
  download(
    'prism-suite.json',
    'data:application/json;charset=utf-8,' +
      encodeURIComponent(
        JSON.stringify(
          { engine: 'zip321 0.8.0', profile: 'Prism testnet v4', cases: results },
          null,
          2,
        ),
      ),
  )
runSuite()
