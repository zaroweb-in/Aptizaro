import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { explain, solve, failure, toggle, mark } from './game.mjs'

const data = JSON.parse(readFileSync('levels.json', 'utf8'))
assert.equal(data.length, 90)
const boards = new Set()
const pairs = ['AB', 'AC', 'AD', 'BC', 'BD', 'CD']
data.forEach((q, i) => {
  assert.equal(q.id, i + 1)
  assert.equal(q.n, [3, 5, 6][Math.floor(i / 30)])
  assert.equal(q.g.length, 6)
  assert.equal(q.t.length, q.n === 6 ? 2 : 1)
  for (const [key] of q.t) {
    assert.match(key, /^(#[56]|[=!~][a-z0-9/]+)$/)
    if (key[0] === '#') continue
    for (const group of key.slice(1).split('/')) {
      assert(group.length >= 2)
      if (key[0] === '~') assert.equal(group.length % 2, 0)
      for (const x of group) assert(parseInt(x, 36) < q.n * q.n)
    }
  }
  q.g.forEach((g, k) => {
    assert.match(g, /^[TSCP]+$/)
    assert.equal(g.length, q.n * q.n)
    assert(!boards.has(g))
    boards.add(g)
    const pass = k < 2 || q.a.includes('ABCD'[k - 2])
    assert.equal(!explain(q, g), pass)
    const bad = q.t.filter(([key]) => failure(g, q.n, key))
    assert.equal(bad.length, pass ? 0 : 1)
  })
  assert.equal(solve(q), q.a)
  assert.deepEqual(
    pairs.filter((p) => mark(q, p).correct),
    [q.a],
  )
  assert.equal(mark(q, q.a).points, 10)
  assert.equal(mark(q, q.a, true).points, 0)
})
for (const n of [3, 5, 6]) {
  for (const p of pairs) {
    assert.equal(data.filter((q) => q.n === n && q.a === p).length, 5)
  }
}
assert.equal(toggle('D', 'A'), 'AD')
assert.equal(toggle('AD', 'B'), 'AD')
assert.equal(toggle('AD', 'A'), 'D')
console.log('Verified 90 questions, 540 grids and 540 pair submissions.')
