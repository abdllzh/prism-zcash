'use strict'
// Input values are parsed requests. All SVG coordinates are derived from numeric
// amounts and slot counts. Never put an address or memo into an HTML string.
function flow(parent, draft, scanned) {
  parent.replaceChildren()
  const report = Prism.report(draft, scanned)
  const outputs = scanned.payments
  const compact = outputs.length > 4
  const list = compact ? outputs.slice(0, 3) : outputs
  const rows = list.map((p) => ({
    index: p.index,
    amount: p.units,
    name: p.address === draft.payments[0].address ? 'Expected address' : 'Other address',
    changed: report.changes.some((c) => c.field !== 'removed' && c.index === p.index),
  }))
  if (compact)
    rows.push({
      index: '…',
      amount: outputs.slice(3).reduce((x, p) => x + p.units, 0n),
      name: 'Other payments',
      changed: !report.ok,
    })
  const tall = rows.length * 70 + 42
  const layer = element(parent, 'div', '', 'ribbons')
  const ns = 'http://www.w3.org/2000/svg'
  function add(to, name, attrs) {
    const el = document.createElementNS(ns, name)
    for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, String(val))
    to.append(el)
    return el
  }
  const svg = add(layer, 'svg', {
    viewBox: '0 0 420 ' + tall,
    role: 'img',
    'aria-label': tr('Payment flow'),
  })
  function write(x, y, value, cls) {
    const el = add(svg, 'text', { x, y, class: cls })
    el.textContent = value
    const max = x === 0 ? 109 : 160
    if (value.length * (cls.startsWith('flowValue') ? 12 : 7.4) > max) {
      el.setAttribute('textLength', String(max))
      el.setAttribute('lengthAdjust', 'spacingAndGlyphs')
    }
  }
  const cy = tall / 2
  write(0, cy - 12, tr('Invoice'), 'flowName')
  write(0, cy + 12, Prism.format(draft.total), 'flowValue')
  const glyphs = []
  rows.forEach((p, i) => {
    const y = cy + (i - (rows.length - 1) / 2) * 72
    const curve = 'M124 ' + cy + ' C186 ' + cy + ' 178 ' + y + ' 241 ' + y
    const color = p.changed ? '#ffab89' : '#bdf679'
    const w = Math.max(1, Number((2000n * p.amount) / scanned.total) / 100)
    add(svg, 'path', {
      d: curve,
      stroke: color,
      'stroke-opacity': 0.24,
      fill: 'none',
      'stroke-width': w,
      'stroke-linecap': 'round',
    })
    add(svg, 'path', {
      d: curve,
      stroke: color,
      'stroke-width': 1.4,
      'stroke-dasharray': '3 6',
      fill: 'none',
      class: 'dashFlow',
    })
    add(svg, 'circle', { cx: 241, cy: y, r: 4, fill: color })
    const dot = add(svg, 'circle', { r: 3.5, fill: color })
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const motion = add(dot, 'animateMotion', {
        dur: '2.7s',
        path: curve,
        repeatCount: 'indefinite',
        begin: '0s',
      })
      glyphs.push(motion)
    } else dot.remove()
    write(258, y - 9, tr(p.name), 'flowName')
    write(258, y + 14, Prism.format(p.amount), 'flowValue' + (p.changed ? ' warn' : ''))
  })
  add(svg, 'circle', { cx: 124, cy, r: 5, fill: '#d5e5ff' })
  const caption = element(parent, 'div', '', 'row flowCaption')
  element(
    caption,
    'span',
    report.ok
      ? tr('Match')
      : draft.total === scanned.total
        ? tr('Same total · different fields')
        : tr('Total changed'),
    report.ok ? 'clearFlow' : 'diffFlow',
  )
  element(caption, 'b', Prism.format(scanned.total) + ' TAZ')
  if (glyphs.length) {
    const pause = element(parent, 'button', tr('Pause'), 'pause')
    pause.onclick = () => {
      if (svg.animationsPaused()) {
        svg.unpauseAnimations()
        pause.textContent = tr('Pause')
      } else {
        svg.pauseAnimations()
        pause.textContent = tr('Play')
      }
    }
  }
}
function splitURI(request) {
  const p = request.payments[0]
  if (p.units < 2n) throw Error(tr('Split needs at least two zatoshis.'))
  const portion = p.units / 5n || 1n
  const other = p.address === Prism.transparent ? Prism.example : Prism.transparent
  return (
    request.uri.replace(/\?amount=[0-9.]+/, '?amount=' + Prism.format(p.units - portion)) +
    '&address.1=' +
    other +
    '&amount.1=' +
    Prism.format(portion)
  )
}
const notices = {
  shielded: 'Shielded receiver available',
  fallback: 'A transparent receiver is also available. Check the wallet preview.',
  public: 'Address and value would be public on chain. Use a shielded address if possible.',
  visible: 'Visible to anyone with this link.',
  phone: 'Possible phone number. Remove before sharing.',
  email: 'Possible email address. Remove before sharing.',
  invisible: 'Invisible characters found. Review the text.',
}
function privacy(box, request) {
  box.replaceChildren()
  if (!request) return
  const findings = PrismSDK.privacyScan(request.uri)
  const risks = ['phone', 'email', 'invisible', 'public']
  const n = findings.filter((f) => risks.includes(f.kind)).length
  const details = element(box, 'details', '', 'privacyBlock')
  const summary = element(
    details,
    'summary',
    tr('Privacy scanner') + ' · ' + (n === 1 ? tr('1 warning') : n + ' ' + tr('warnings')),
  )
  if (n) {
    summary.className = 'diff'
    details.open = true
  }
  for (const f of findings)
    element(
      details,
      'p',
      '#' + f.index + ' · ' + tr(f.field) + ' — ' + tr(notices[f.kind]),
      risks.includes(f.kind) ? 'diff' : '',
    )
  element(details, 'small', tr('Pattern checks can miss private data. Review the text yourself.'))
}
