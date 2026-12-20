'use strict'
const Bench = (() => {
  const RAYS = [
    'M69 91 119 71 192 22',
    'M69 91 125 83 192 67',
    'M69 91 131 97 192 113',
    'M69 91 139 111 192 158',
  ]
  function caption(result) {
    if (result.status === 'different') return result.reason === 'count' ? '1 of 2' : 'Different'
    return result.status === 'match' ? 'Match' : 'Refused'
  }
  const colors = { match: '#aeefa4', refused: '#ffb08e', different: '#f8d170' }
  const filters = [
    ['cases', 'Generated'],
    ['matched', 'All match'],
    ['differences', 'Differences'],
    ['versionChanges', 'Version changes'],
  ]
  let rows = [],
    active,
    editing = false,
    filter = 'cases',
    page = 0,
    ticket = 0,
    reportText,
    reportID,
    busy = false
  const per = 8
  function score() {
    const counts = Matrix.summary(rows)
    $('scoreboard').replaceChildren()
    for (const [k, label] of filters) {
      const b = element($('scoreboard'), 'button', '', k)
      b.dataset.metric = k
      b.setAttribute('aria-pressed', String(filter === k))
      element(b, 'b', String(counts[k]))
      element(b, 'span', label)
      b.onclick = () => {
        filter = k
        page = 0
        $('group').value = $('query').value = ''
        score()
        table()
        const first = filtered()[0]
        if (first) choose(first)
      }
    }
  }
  function filtered() {
    const term = $('query').value.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (!$('group').value || r.group === $('group').value) &&
        { cases: true, matched: !r.differs, differences: r.differs, versionChanges: r.changed }[
          filter
        ] &&
        (r.id + ' ' + r.name + ' ' + r.receiver).toLowerCase().includes(term),
    )
  }
  function table() {
    const list = filtered(),
      start = page * per
    const t = $('runs')
    t.replaceChildren()
    const head = t.createTHead().insertRow()
    for (const v of ['Sample', 'Receiver', ...Matrix.versions]) element(head, 'th', v)
    const body = t.createTBody()
    for (const r of list.slice(start, start + per)) {
      const tr = body.insertRow()
      tr.dataset.case = r.id
      tr.classList.toggle('activeRow', r === active && !editing)
      const b = element(tr.insertCell(), 'button', r.name)
      b.title = r.id
      tr.onclick = () => {
        choose(r)
        $('bench').scrollIntoView({ block: 'center' })
      }
      element(tr, 'td', r.receiver)
      for (const result of r.outcomes) element(tr, 'td', caption(result), 'out-' + result.status)
    }
    $('prevCases').disabled = !start
    $('nextCases').disabled = start + per >= list.length
    text(
      'range',
      list.length
        ? start + 1 + '–' + Math.min(start + per, list.length) + ' / ' + list.length
        : 'No matching cases',
    )
  }
  function metrics(memo) {
    $('byteMetrics').replaceChildren()
    for (const [n, label] of [
      [Prism.bytes(memo).length, 'UTF-8 bytes'],
      [memo.length, 'UTF-16 units'],
      [[...memo].length, 'Code points'],
    ]) {
      const box = element($('byteMetrics'), 'div', '')
      element(box, 'b', String(n))
      element(box, 'small', label)
    }
  }
  function display(r) {
    $('parserList').replaceChildren()
    $('rays').replaceChildren()
    text('resultLabel', r.changed ? 'Version change' : r.differs ? 'Difference' : 'All match')
    $('resultLabel').className = r.differs ? 'drift' : 'aligned'
    r.outcomes.forEach((res, i) => {
      const line = element($('parserList'), 'div', '', 'parser')
      element(line, 'span', Matrix.versions[i])
      element(line, 'b', caption(res), res.status)
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      path.setAttribute('d', RAYS[i])
      path.setAttribute('stroke', colors[res.status])
      path.setAttribute('fill', 'none')
      path.setAttribute('stroke-width', '2')
      $('rays').append(path)
    })
    let reason = 'All four parsers returned matching payment fields.'
    if (
      r.changed &&
      r.outcomes[2].reason === 'count' &&
      r.outcomes[3].reason === 'uris.multiple-payments'
    )
      reason = 'Beta 361 returns only the first payment. Beta 362 refuses the whole request.'
    else if (r.outcomes.slice(2).every((v) => v.reason === 'uris.memo-too-long'))
      reason =
        'Both Zingo parsers limit decoded text to 511 UTF-16 units. Try the same byte count in Cyrillic.'
    else if (r.differs)
      reason = r.id
        ? 'Parser results differ. Inspect the report.'
        : 'Parser results differ for this local memo.'
    text('diagnosis', reason)
    $('bug').disabled = !r.id || editing
  }
  function choose(r) {
    if (!r) return
    active = r
    editing = false
    ticket++
    text('caseToken', r.id)
    $('memoTest').readOnly = true
    $('inputNotice').textContent = ''
    const isMemo = r.group === 'unicode'
    $('unicodeTools').hidden = !isMemo
    $('otherInput').hidden = isMemo
    text('inputTitle', isMemo ? 'Unicode lab' : 'Payment request')
    $('editMemo').hidden = $('byteSteps').hidden = false
    $('applyMemo').hidden = $('undoMemo').hidden = true
    if (isMemo) {
      const memo = Matrix.fill(r.key, r.bytes)
      $('memoTest').value = memo
      $('memoTest').scrollTop = 0
      metrics(memo)
      for (const [id, values] of [
        ['alphabets', Object.keys(Matrix.presets)],
        ['byteSteps', [16, 256, 510, 511, 512]],
      ]) {
        $(id).replaceChildren()
        for (const v of values) {
          const b = element($(id), 'button', id === 'alphabets' ? Matrix.presets[v][0] : v + ' B')
          b.dataset.value = v
          b.setAttribute('aria-pressed', String(v === r.key || v === r.bytes))
          b.onclick = () => {
            const key = id === 'alphabets' ? v : r.key
            const bytes = id === 'byteSteps' ? v : r.bytes
            choose(
              rows.find((x) => x.key === key && x.bytes === bytes && x.receiver === r.receiver),
            )
          }
        }
      }
      text(
        'inputNotice',
        tr('Sample character') +
          ' · ' +
          Matrix.presets[r.key][1] +
          ' · U+' +
          Matrix.presets[r.key][1].codePointAt(0).toString(16).toUpperCase().padStart(4, '0') +
          ' · ' +
          r.receiver,
      )
    } else {
      const box = $('otherInput')
      box.replaceChildren()
      const req = Prism.verified(r.uri)
      for (const payment of req.payments) {
        const line = element(box, 'div', '', 'row payout')
        element(line, 'span', '#' + payment.index + ' · ' + payment.type)
        element(line, 'b', Prism.format(payment.units) + ' TAZ')
        if (payment.label) element(box, 'p', 'Label + message · ' + payment.label)
      }
      element(box, 'pre', r.uri)
      const back = element(box, 'button', '← Unicode lab')
      back.onclick = () => reset()
    }
    display(r)
    table()
  }
  function pending() {
    ticket++
    $('parserList').replaceChildren()
    $('rays').replaceChildren()
    text('resultLabel', 'Edited')
    text('diagnosis', 'Press Compare to run this memo locally.')
    $('bug').disabled = true
    metrics($('memoTest').value)
    text('inputNotice', 'Private input excluded from exports. Use test data only.')
  }
  $('editMemo').onclick = () => {
    editing = true
    $('memoTest').readOnly = false
    $('editMemo').hidden = $('byteSteps').hidden = true
    $('applyMemo').hidden = $('undoMemo').hidden = false
    text('caseToken', 'Local only · Sapling')
    pending()
    $('memoTest').select()
  }
  $('memoTest').oninput = pending
  $('undoMemo').onclick = () => choose(active)
  $('applyMemo').onclick = async () => {
    const seq = ++ticket
    try {
      const result = await Matrix.run(Matrix.custom($('memoTest').value))
      if (seq === ticket) display(result)
    } catch (e) {
      if (seq === ticket) text('diagnosis', e.message)
    }
  }
  function reset() {
    filter = 'cases'
    page = 0
    $('query').value = $('group').value = ''
    score()
    choose(rows[0])
  }
  $('query').oninput = $('group').onchange = () => {
    page = 0
    table()
  }
  $('prevCases').onclick = () => {
    page--
    table()
  }
  $('nextCases').onclick = () => {
    page++
    table()
  }
  $('clearFilters').onclick = reset
  $('bug').onclick = async () => {
    if (!active?.id || editing) return
    const seq = ticket
    const result = await Matrix.report(active.id)
    if (seq !== ticket) return
    showReport(active.id, result, 'Compatibility report')
  }
  function showReport(id, result, title) {
    reportText = result
    reportID = id
    text('reportTitle', title)
    text('reportBody', result)
    $('reportDialog').showModal()
  }
  $('closeReport').onclick = () => $('reportDialog').close()
  function save(name, body, type) {
    const url = URL.createObjectURL(new Blob([body], { type }))
    download(name, url)
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  $('saveBug').onclick = () => save('prism-' + reportID + '.md', reportText, 'text/markdown')
  $('getResults').onclick = () =>
    save(
      'prism-lab-results.json',
      JSON.stringify(
        {
          scope: 'Public fixtures only. Simulated Zingo address checks.',
          parsers: Matrix.versions,
          summary: Matrix.summary(rows),
          results: rows.map(({ uri, ...rest }) => rest),
        },
        null,
        2,
      ),
      'application/json',
    )
  async function execute() {
    if (busy) return
    busy = true
    GuardView.pending('Running the public suite…')
    $('guardRun').disabled = true
    $('runMatrix').disabled = $('bug').disabled = $('getResults').disabled = true
    $('home').setAttribute('aria-busy', 'true')
    try {
      const list = await Matrix.all(async (n, total) => {
        text('runState', n + ' / ' + total)
        await new Promise((resolve) => setTimeout(resolve, 15))
      })
      GuardView.load(list)
      rows = list
      reset()
      text('runState', '✓ Completed locally')
    } catch (e) {
      GuardView.pending('Check failed. No release decision.')
      text('runState', 'Run failed · ' + e.message)
    } finally {
      $('home').removeAttribute('aria-busy')
      $('guardRun').disabled = false
      $('runMatrix').disabled = false
      $('getResults').disabled = !rows.length
      busy = false
    }
  }
  $('runMatrix').onclick = execute
  execute()
  return {
    showReport,
    openCase(id) {
      const row = rows.find((r) => r.id === id)
      if (!row || busy) return
      navigate('home')
      filter = 'cases'
      page = 0
      $('group').value = ''
      $('query').value = id
      score()
      choose(row)
      $('bench').scrollIntoView({ block: 'center' })
    },
    refresh() {
      if (!rows.length) return
      score()
      table()
      if (!editing) choose(active)
      text('runState', '✓ Completed locally')
    },
  }
})()
