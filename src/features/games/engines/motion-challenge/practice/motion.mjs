const colors = ['cyan', 'violet', 'amber', 'emerald', 'blue', 'orange']
const directions = { L: -1, R: 1, U: -6, D: 6 }
const coord = (i) => ({ row: Math.floor(i / 6), col: i % 6 })
export function readBank(text) {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length % 2) throw Error('Truncated bank')
  const records = []
  for (let i = 0; i < lines.length; i += 2) {
    const [id, s, m, p] = lines[i].split('|')
    if (!/^[.o*#A-Z]{36}$/.test(s) || s.split('o').length !== 2 || s.split('*').length !== 2)
      throw Error(id)
    const letters = [...new Set([...s].filter((c) => /[A-Z]/.test(c)))].sort()
    const pieces = ['o', ...letters].map((c, j) => {
      const pos = [...s].flatMap((v, k) => (v === c ? [k] : []))
      const first = pos[0],
        n = pos.length,
        d = j ? pos[1] - first : 0
      if (
        j &&
        (![2, 3].includes(n) ||
          ![1, 6].includes(d) ||
          (d === 1 && (first % 6) + n > 6) ||
          pos.at(-1) !== first + (n - 1) * d)
      )
        throw Error(id + ' invalid block ' + c)
      return { c, n, d, first }
    })
    const piecesById = Object.fromEntries(pieces.map((o, j) => [o.c, j]))
    const q = {
      id,
      s,
      m: +m,
      p: +p,
      pieces,
      piecesById,
      goal: s.indexOf('*'),
      start: pieces.map((o) => o.first),
      answer: lines[i + 1].trim().split(/ +/),
    }
    if (q.m !== q.answer.length) throw Error(id + ' target mismatch')
    records.push(q)
  }
  return records
}
export function grid(q, pos) {
  const cells = [...q.s].map((x) => (x === '#' ? '#' : '.'))
  q.pieces.forEach(({ c, n, d }, j) => {
    for (let k = 0; k < n; k++) cells[pos[j] + d * k] = c
  })
  return cells
}
export function moves(q, pos) {
  if (pos[0] === q.goal) return []
  const g = grid(q, pos),
    out = []
  q.pieces.forEach(({ c, n, d }, j) => {
    for (const dir of j === 0 ? 'UDLR' : d === 1 ? 'LR' : 'UD') {
      const step = directions[dir]
      let tip = pos[j] + (step > 0 ? (n - 1) * d : 0)
      for (let k = 1; k <= 5; k++) {
        if ((step === 1 && tip % 6 === 5) || (step === -1 && tip % 6 === 0)) break
        tip += step
        if (g[tip] !== '.' || (j !== 0 && tip === q.goal)) break
        const to = pos[j] + step * k
        out.push({ code: c + dir + k, j, to, tip })
      }
    }
  })
  return out
}
export function advance(pos, move) {
  const next = pos.slice()
  next[move.j] = move.to
  return next
}
export function replay(q) {
  const states = [q.start],
    steps = []
  for (const token of q.answer) {
    const pos = states.at(-1)
    const move = moves(q, pos).find((v) => v.code === token)
    if (!move) throw Error(q.id + ' illegal slide ' + token)
    const { row: toRow, col: toCol } = coord(move.to)
    steps.push(
      move.j === 0
        ? { kind: 'ball', toRow, toCol }
        : { kind: 'block', blockId: token[0], toRow, toCol },
    )
    states.push(advance(pos, move))
  }
  if (states.at(-1)[0] !== q.goal) throw Error(q.id + ' goal not reached')
  return { states, steps }
}
export function solve(q, start = q.start, limit = 25000) {
  if (start[0] === q.goal) return []
  const queue = [{ pos: start, prev: -1 }],
    key = (p) => String.fromCharCode(...p)
  const seen = new Set([key(start)])
  for (let head = 0; head < queue.length; head++) {
    const { pos } = queue[head]
    for (const move of moves(q, pos)) {
      const next = advance(pos, move)
      if (next[0] === q.goal) {
        const path = [move.code]
        for (let a = head; a > 0; a = queue[a].prev) path.push(queue[a].code)
        return path.reverse()
      }
      const k = key(next)
      if (seen.has(k)) continue
      if (seen.size >= limit) return null
      seen.add(k)
      queue.push({ pos: next, prev: head, code: move.code })
    }
  }
  return null
}
export function score(used, target, shown = false) {
  const extra = used - target
  if (shown) return 0
  if (extra <= 0) return 15
  if (extra <= 3) return 12
  return Math.max(4, 10 - Math.floor((extra - 3) / 2))
}
export function tier(n) {
  if (n <= 80) return ['Easy', 'Medium', 'Hard', 'Expert'][Math.floor((n - 1) / 20)]
  return ['Easy', 'Medium', 'Hard', 'Expert'][Math.floor((n - 81) / 25)]
}
export function formatRecord(q) {
  const levelNumber = Number(q.id.slice(1))
  const initialBoard = {
    ball: coord(q.start[0]),
    target: coord(q.goal),
    walls: [...q.s].flatMap((s, k) => (s === '#' ? [coord(k)] : [])),
    blocks: q.pieces.slice(1).map((b, i) => ({
      id: b.c,
      ...coord(b.first),
      length: b.n,
      color: colors[i % colors.length],
      orientation: b.d === 1 ? 'horizontal' : 'vertical',
    })),
  }
  const rows = q.s.match(/.{6}/g),
    solutionPath = replay(q).steps
  const base = { rows, initialBoard, optimalMoves: q.m, solutionPath, answer: q.answer.join(' ') }
  if (q.id[0] === 'S')
    return {
      ...base,
      puzzleId: 'REF-' + q.id.slice(1),
      printedTarget: q.p,
      sourcePages: [levelNumber],
    }
  const puzzleId = 'MC-' + String(levelNumber).padStart(2, '0') + (q.p === -1 ? '-v2' : '')
  return { ...base, levelNumber, puzzleId, difficulty: tier(levelNumber) }
}
