import assert from 'node:assert/strict'
import { tieOut } from './reconcile.mjs'

// Enumerate each distinct ordering once, even for cloned array values.
function* orders(rows) {
  if (!rows.length) yield []
  const seen = new Set()
  for (const [i, row] of rows.entries()) {
    const key = JSON.stringify(row)
    if (seen.has(key)) continue
    seen.add(key)
    for (const tail of orders(rows.toSpliced(i, 1))) yield [row, ...tail]
  }
}
const a = ['A','77','V1','007','invoice','USD','1200']
const b = a.with(0, 'B')
const credit = ['A','78','V1','007','credit','EUR','200']
const batch = [a, [...a], a.with(6,'1250'), b, credit, [...credit], null]
let n = 0
for (const input of orders(batch)) {
  const result = tieOut(input, {rowCount:7, raw:{USD:'4850', EUR:'-400'}})
  assert.deepEqual(result.counts, {invalid:1, conflict:3, replay:1, review:0, clean:2})
  assert.equal(result.currencies.USD.clean, '1200')
  assert.equal(result.currencies.USD.conflict, '3650')
  assert.equal(result.currencies.EUR.clean, '-200')
  let seenCredit = false
  for (const [i, row] of input.entries()) {
    const expected = !row ? 'invalid' : row[0] === 'B' ? 'clean' :
      row[4] === 'invoice' ? 'conflict' : seenCredit ? 'replay' : 'clean'
    assert.equal(result.trace[i].status, expected)
    if (row?.[4] === 'credit') seenCredit = true
  }
  n++
}
assert.equal(n, 1260)
console.log(n, 'distinct orderings passed')
