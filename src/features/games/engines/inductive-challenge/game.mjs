const letters = 'ABCD'
const shapes = { T: 'triangle', S: 'square', C: 'circle', P: 'plus' }
const names = { 3: 'Easy', 5: 'Medium', 6: 'Hard' }
const cells = (s) => [...s].map((x) => parseInt(x, 36))
const clock = (s) =>
  String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')

export function failure(grid, n, key) {
  const pos = (i) => 'R' + (1 + Math.floor(i / n)) + 'C' + (1 + (i % n))
  const op = key[0]
  if (op === '#') {
    const peak = Math.max(...[...new Set(grid)].map((x) => grid.split(x).length - 1))
    return peak === Number(key.slice(1)) ? '' : 'Highest count is ' + peak + '.'
  }
  for (const part of key.slice(1).split('/')) {
    const ix = cells(part)
    for (let k = 1; k < ix.length; k += op === '~' ? 2 : 1) {
      const v = ix[k]
      const u = op === '~' ? ix[k - 1] : ix[0]
      if (op === '!') {
        const hit = ix.slice(0, k).find((i) => grid[i] === grid[v])
        if (hit != null) return pos(hit) + ' and ' + pos(v) + ' repeat a shape.'
      } else if (grid[u] !== grid[v]) {
        return pos(u) + ' and ' + pos(v) + ' differ.'
      }
    }
  }
  return ''
}

export function explain(q, g) {
  for (const [key] of q.t) {
    const error = failure(g, q.n, key)
    if (error) return error
  }
  return ''
}

export function solve(q) {
  return [...letters].filter((x, i) => !explain(q, q.g[i + 2])).join('')
}

export function toggle(pair, x) {
  if (!letters.includes(x) || x.length !== 1) return pair
  if (pair.includes(x)) return pair.replace(x, '')
  return pair.length === 2 ? pair : [...(pair + x)].sort().join('')
}

export function mark(q, selected, helped = false) {
  const key = solve(q)
  if (key.length !== 2 || q.a !== key) throw Error('Check puzzle ' + q.id)
  const correct = selected === key
  return { key, correct, points: correct && !helped ? 10 : 0 }
}

const css = `
:host{display:block;color:#192044;font:16px/1.45 system-ui}
*{box-sizing:border-box}
main{max-width:840px;margin:auto;background:#f6f6fe;padding:16px;border-radius:16px}
header,footer,.bar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
header{justify-content:space-between}
h2,p,h3{margin:6px 0 10px} h2{letter-spacing:-.04em;font-size:1.45rem}
small{color:#525678} b,time{font-variant-numeric:tabular-nums}
button,select{font:inherit;min-height:44px;color:inherit;cursor:pointer;
background:white;border:1px solid #acb3cf;border-radius:10px;padding:8px 12px}
button:focus-visible,select:focus-visible{outline:3px solid #e35b24}
button:disabled{opacity:.5;cursor:default}
.primary{background:#4338ae;color:white;border-color:#4338ae;font-weight:700}
.scene{display:grid;grid-template-columns:1fr 2fr;gap:16px;margin:14px 0}
.ref,.opts{display:grid;gap:10px;align-content:start}
.opts{grid-template-columns:repeat(2,minmax(0,1fr))}
.ref{background:#e3e4fb;padding:8px;border-radius:12px}
.opts h3,.ref h3{grid-column:1/-1;font-size:1rem;text-align:center}
.opts h3{margin-top:14px}
.cell{display:block;width:100%;padding:4px;border-radius:10px;text-align:center}
button.cell{border:2px solid #c6c9df}
.cell[aria-pressed=true]{background:#e7e5ff;border-color:#4539bc}
.cell.win{background:#cff7e7;border-color:#007257}
.cell.miss{background:#ffdfd8;border-color:#b33e26}
.cell:disabled{opacity:1}
.cell b{font-size:.87rem} svg{display:block;margin:4px auto;width:100%;
max-width:186px;background:white}
.result{background:#fff;padding:12px;border-radius:12px;margin:12px 0}
progress{width:100%;height:8px;accent-color:#4338ae}
@media(max-width:620px){
main{padding:10px}.scene{grid-template-columns:1fr;gap:4px}
.ref,.opts{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.ref{padding:5px}.opts h3,.ref h3{margin:3px 0}
.cell{padding:3px}.cell b{font-size:.78rem} h2{font-size:1.2rem}
}
`

const icons = {
  S: '<rect x="5" y="5" width="14" height="14" fill="#08765c"/>',
  T: '<path d="M12 3L21 20H3Z" fill="#214d9f"/>',
  P: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z" fill="#c54515"/>',
  C: '<circle cx="12" cy="12" r="8" fill="#963bc1"/>',
}

function board(g, n) {
  const side = 24 * n
  let cellsSvg = '',
    alt = ''
  for (let i = 0; i < g.length; i++) {
    const x = (i % n) * 24,
      y = Math.floor(i / n) * 24
    if (i % n === 0) alt += ' Row ' + (i / n + 1) + '.'
    alt += ' ' + shapes[g[i]]
    cellsSvg +=
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ')">' +
      '<rect width="24" height="24" fill="white" stroke="#cad0e0"/>' +
      icons[g[i]] +
      '</g>'
  }
  return (
    '<svg role="img" aria-label="' +
    alt +
    '" viewBox="0 0 ' +
    side +
    ' ' +
    side +
    '">' +
    cellsSvg +
    '</svg>'
  )
}

export function mount(host, levels, uid) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' })
  let i = 0,
    sprint = false,
    phase = 'menu',
    selected = '',
    points = 0
  let start = 0,
    elapsed = 0,
    hint = false,
    revealed = false,
    result = null
  let answered = 0,
    right = 0,
    moves = 0,
    pauseAt = 0,
    before = ''
  const now = () => performance.now()
  const prefix = 'az.inductive.v1.' + uid + '.'
  function read(k) {
    try {
      return localStorage.getItem(prefix + k)
    } catch {
      return null
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem(prefix + k, String(v))
    } catch {
      return
    }
  }
  const btn = (id, text, cls = '', off = false) =>
    '<button type="button" data-id="' +
    id +
    '" class="' +
    cls +
    '"' +
    (off ? ' disabled' : '') +
    '>' +
    text +
    '</button>'
  function html(body) {
    root.innerHTML = '<style>' + css + '</style><main>' + body + '</main>'
  }
  function menu() {
    phase = 'menu'
    const choices = levels
      .map(
        (q, k) =>
          '<option value="' +
          k +
          '">' +
          names[q.n] +
          ' / ' +
          q.id +
          (read('done.' + q.id) ? ' / solved' : '') +
          '</option>',
      )
      .join('')
    html(
      '<small>APTIZARO / ABSTRACT REASONING</small>' +
        '<h2>Inductive Challenge</h2><p>Study two examples. Choose the two ' +
        'grids that obey the same rule. Shapes may change between grids.</p>' +
        '<p>Practice starts at your chosen level. Sprint starts at 1 and ' +
        'gives you four minutes. An unaided correct pair earns 10 points.</p>' +
        '<div class="bar"><select aria-label="Practice level">' +
        choices +
        '</select>' +
        btn('practice', 'Start practice', 'primary') +
        btn('sprint', 'Start sprint') +
        '</div>',
    )
    const idx = Number(read('last'))
    root.querySelector('select').value = String(levels[idx] ? idx : 0)
  }
  function next() {
    selected = ''
    moves = 0
    hint = revealed = false
    result = null
    phase = 'playing'
    if (!sprint) {
      save('last', i)
      start = now()
      elapsed = 0
    }
    render()
  }
  function tick() {
    if (phase !== 'playing' && phase !== 'review') return
    if (sprint || phase === 'playing') elapsed = now() - start
    if (sprint && elapsed >= 240000) {
      end('Time is up')
      return
    }
    const seconds = Math.floor(elapsed / 1000)
    const node = root.querySelector('time')
    if (node) node.textContent = clock(sprint ? 240 - seconds : seconds)
    const bar = root.querySelector('progress')
    if (bar) bar.value = sprint ? 240000 - elapsed : i + 1
  }
  function end(title) {
    phase = 'end'
    const accuracy = answered ? Math.round((right * 100) / answered) : 0
    html(
      '<h2>' +
        title +
        '</h2><p>' +
        points +
        ' points / ' +
        right +
        ' of ' +
        answered +
        ' correct / ' +
        accuracy +
        '% accuracy</p>' +
        '<p>Revealed questions are excluded from accuracy.</p>' +
        btn('menu', 'Choose a level', 'primary'),
    )
  }
  function render(focus = '') {
    const q = levels[i],
      open = phase === 'playing'
    let examples = '',
      opts = '',
      detail = ''
    q.g.slice(0, 2).forEach((g, j) => {
      examples += '<div class="cell"><b>Example ' + (j + 1) + '</b>' + board(g, q.n) + '</div>'
    })
    q.g.slice(2).forEach((g, j) => {
      const x = letters[j],
        picked = selected.includes(x)
      const yes = !open && result.key.includes(x)
      const cls = open ? '' : yes ? ' win' : picked ? ' miss' : ''
      const label = open ? (picked ? ' / selected' : '') : yes ? ' / match' : ' / no'
      opts +=
        '<button type="button" data-id="' +
        x +
        '" class="cell' +
        cls +
        '" aria-pressed="' +
        picked +
        '"' +
        (!open ? ' disabled' : '') +
        '>' +
        '<b>' +
        x +
        label +
        '</b>' +
        board(g, q.n) +
        '</button>'
      if (!open && !yes) detail += '<p>' + x + ' - ' + explain(q, g) + '</p>'
    })
    let help = ''
    if (hint && open) {
      const op = q.t[0][0][0]
      const clues = {
        '=': 'Look for solid groups.',
        '!': 'Look for repeats.',
        '#': 'Count each shape.',
        '~': 'Compare corresponding positions.',
      }
      help =
        '<p role="status">' +
        clues[op] +
        (q.t.length === 2 ? ' Check both conditions.' : '') +
        '</p>'
    }
    const more = i + 1 < levels.length
    const feedback = open
      ? ''
      : '<div class="result" role="status"><b>' +
        (revealed ? 'Solution' : result.correct ? 'Correct' : 'Try the rule below') +
        ' / ' +
        result.key.split('').join(' + ') +
        ' / +' +
        result.points +
        ' points</b><p>' +
        q.t.map((t) => t[1]).join(' ') +
        '</p>' +
        detail +
        '</div>'
    const actions = open
      ? btn('send', 'Submit ' + selected.length + '/2', 'primary', selected.length !== 2) +
        btn('clear', 'Clear') +
        (sprint ? '' : btn('hint', 'Hint', '', hint) + btn('show', 'Show solution'))
      : btn('next', more ? 'Next level' : 'See results', 'primary')
    html(
      '<header><h2>' +
        names[q.n] +
        ' / ' +
        q.id +
        ' of ' +
        levels.length +
        '</h2><b>' +
        points +
        ' pts / <time></time></b></header>' +
        '<progress aria-label="Progress" max="' +
        (sprint ? 240000 : levels.length) +
        '"></progress><div class="scene"><div class="ref"><h3>Examples</h3>' +
        examples +
        '</div><div class="opts"><h3>Choose two matches</h3>' +
        opts +
        '</div></div>' +
        help +
        feedback +
        '<footer>' +
        actions +
        (open || sprint ? btn('pause', 'Pause') : '') +
        btn('menu', 'Exit') +
        '</footer><p><small>Selections made: ' +
        moves +
        (hint ? ' / Hint used. No points this round.' : '') +
        '</small></p>',
    )
    tick()
    if (focus) root.querySelector('[data-id="' + focus + '"]')?.focus()
  }
  function act(id) {
    tick()
    if (id === 'menu') return menu()
    if (phase === 'menu' && ['practice', 'sprint'].includes(id)) {
      sprint = id === 'sprint'
      i = sprint ? 0 : Number(root.querySelector('select').value)
      points = answered = right = 0
      start = now()
      return next()
    }
    if (phase === 'paused' && id === 'resume') {
      start += now() - pauseAt
      phase = before
      return render()
    }
    if (id === 'pause' && (phase === 'playing' || (phase === 'review' && sprint))) {
      pauseAt = now()
      before = phase
      phase = 'paused'
      return html('<h2>Paused</h2>' + btn('resume', 'Resume', 'primary'))
    }
    if (id === 'next' && phase === 'review') {
      if (++i === levels.length) return end('Session complete')
      return next()
    }
    if (phase !== 'playing') return
    if (id.length === 1 && letters.includes(id)) {
      const pair = toggle(selected, id)
      if (pair.length > selected.length) moves++
      selected = pair
      return render(id)
    }
    if (id === 'clear') {
      selected = ''
      return render(id)
    }
    if (!sprint && id === 'hint') {
      hint = true
      return render()
    }
    if (id !== 'send' && id !== 'show') return
    if (id === 'send' && selected.length !== 2) return
    if (id === 'show' && sprint) return
    revealed = id === 'show'
    phase = 'review'
    const q = levels[i]
    result = mark(q, revealed ? '' : selected, hint || revealed)
    if (!revealed) {
      answered++
      if (result.correct) {
        right++
        save('done.' + q.id, 1)
      }
      points += result.points
    }
    render('next')
  }
  function onClick(e) {
    const target = e.target.closest('[data-id]')
    if (target && !target.disabled) act(target.dataset.id)
  }
  root.addEventListener('click', onClick)
  const timer = setInterval(tick, 150)
  menu()
  return () => {
    clearInterval(timer)
    root.removeEventListener('click', onClick)
    root.replaceChildren()
  }
}
