'use strict'
const GuardView = (() => {
  let rows,
    report,
    strict = false,
    reverse = false,
    changesOnly = false
  function pressed(id, active) {
    $(id).setAttribute('aria-pressed', String(active))
  }
  function card(id, b, label) {
    const box = $(id)
    box.replaceChildren()
    const heading = element(box, 'div', '', 'row')
    const title = element(heading, 'div', '')
    element(title, 'small', label)
    element(title, 'strong', 'Zingo β ' + b.tag)
    const badge = element(heading, 'b', b.decision, 'verdict ' + b.decision)
    badge.setAttribute('aria-label', tr(label) + ' ' + b.decision)
    const stats = element(box, 'div', '', 'guardStats')
    for (const [n, title, css] of [
      [b.match, 'Matched', 'match'],
      [b.changed, 'Partial or changed', 'changed'],
      [b.refused + b.unexpected, 'Refused', 'refused'],
    ]) {
      const stat = element(stats, 'div', '', css)
      element(stat, 'b', String(n))
      element(stat, 'span', title)
    }
    const line = element(box, 'div', '', 'guardLine')
    line.setAttribute('aria-hidden', 'true')
    for (const [n, cls] of [
      [b.match, 'match'],
      [b.changed, 'changed'],
      [b.refused + b.unexpected, 'refused'],
    ]) {
      for (let i = 0; i < n; i++) element(line, 'span', '', cls)
    }
    const foot = element(box, 'div', '', 'row guardCardFoot')
    element(foot, 'span', tr('Blocking cases') + ' · ' + b.blocking)
    element(foot, 'span', tr('Unexpected refusals') + ' · ' + b.unexpected)
  }
  function drawTable() {
    const { before, after, exceptions } = report
    pressed('onlyTransitions', changesOnly)
    pressed('allOutliers', !changesOnly)
    const table = $('guardDiff')
    table.replaceChildren()
    const head = table.createTHead().insertRow()
    for (const title of ['Case ID', 'Beta ' + before.id, 'Beta ' + after.id, 'Candidate'])
      element(head, 'th', title)
    const body = table.createTBody()
    for (const x of exceptions) {
      if (changesOnly && x.before.detail === x.after.detail) continue
      const row = body.insertRow()
      const link = element(row.insertCell(), 'button', x.id + ' ↗')
      link.onclick = () => Bench.openCase(x.id)
      for (const a of [x.before, x.after]) {
        const label =
          a.kind === 'match'
            ? 'Match'
            : a.detail === 'different: count'
              ? '1 of 2'
              : a.kind === 'changed'
                ? a.detail
                : a.detail === 'uris.multiple-payments'
                  ? 'Refused · two payments'
                  : a.detail === 'uris.memo-too-long'
                    ? 'Refused · length'
                    : 'Unexpected refusal'
        element(row.insertCell(), 'span', label, 'guardType ' + a.kind)
      }
      const blocks = x.after.kind !== 'match' && (strict || x.after.kind !== 'refused')
      element(
        row.insertCell(),
        'b',
        blocks ? 'BLOCK' : x.after.kind === 'match' ? 'Match' : 'Allowed refusal',
        blocks ? 'BLOCK' : '',
      )
    }
    if (!body.rows.length) element(body.insertRow().insertCell(), 'span', 'No matching cases')
  }
  function render() {
    if (!rows) return
    const r = ReleaseGuard.compare(rows, reverse ? '361' : '362', strict)
    report = r
    pressed('integrity', !strict)
    pressed('strict', strict)
    text(
      'guardRule',
      strict
        ? 'Every payment field must match in all 256 cases.'
        : 'Block partial or changed results. Allow only expected refusals.',
    )
    card('guardBefore', r.before, 'Baseline')
    card('guardAfter', r.after, 'Candidate')
    text(
      'guardHeadline',
      tr('Partial or changed') + '   ' + r.before.changed + ' → ' + r.after.changed,
    )
    text(
      'guardExplain',
      tr('Version changes') +
        ' · ' +
        r.transitions +
        '     /     ' +
        tr('Candidate') +
        ' ' +
        r.after.id +
        ' · ' +
        r.after.decision,
    )
    text('guardCommand', ReleaseGuard.command(r))
    text('copyGuard', 'Copy command')
    drawTable()
    $('guardData').hidden = false
    $('guardReport').disabled = false
    text('guardStatus', '')
  }
  function pending(message) {
    report = rows = null
    $('guardData').hidden = true
    $('guardReport').disabled = true
    text('guardStatus', message)
  }
  $('guardRun').onclick = () => $('runMatrix').click()
  $('strict').onclick = () => {
    strict = true
    render()
  }
  $('integrity').onclick = () => {
    strict = false
    render()
  }
  $('reverseBuilds').onclick = () => {
    reverse = !reverse
    render()
  }
  $('allOutliers').onclick = () => {
    changesOnly = false
    drawTable()
  }
  $('onlyTransitions').onclick = () => {
    changesOnly = true
    drawTable()
  }
  $('guardReport').onclick = () => {
    if (!report) return
    Bench.showReport(
      'release-' + report.after.id + '-' + report.policy,
      ReleaseGuard.markdown(report),
      'Release report',
    )
  }
  $('copyGuard').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('guardCommand').textContent)
      text('copyGuard', 'Copied ✓')
    } catch {
      const range = document.createRange()
      range.selectNodeContents($('guardCommand'))
      getSelection().removeAllRanges()
      getSelection().addRange(range)
    }
  }
  return {
    pending,
    refresh: render,
    load(list) {
      rows = list
      render()
    },
  }
})()
