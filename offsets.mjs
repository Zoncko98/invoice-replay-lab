import { tieOut } from './reconcile.mjs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

// Pair each imported line with its independently supplied, immutable source
// line ID. The source contains every expected copy, even legitimate replays.
export function compareLines(source, received) {
  function index(lines) {
    const map = new Map()
    for (const {line, row} of lines) {
      if (typeof line !== 'string' || !line.trim() || map.has(line))
        throw Error('Missing or repeated line ID')
      map.set(line, row)
    }
    return map
  }
  const ref = index(source), actual = index(received)
  const summary = tieOut([...actual.values()])
  const changes = [], buckets = new Map()
  for (const line of new Set([...ref.keys(), ...actual.keys()])) {
    if (!ref.has(line) || !actual.has(line)) {
      changes.push({line, reason:ref.has(line) ? 'missing' : 'unexpected'})
      continue
    }
    const a = ref.get(line), b = actual.get(line)
    if ([a,b].some(row => tieOut([row]).counts.invalid)) {
      changes.push({line, reason:'invalid'})
      continue
    }
    if (a.slice(0,6).some((field,i) => field !== b[i])) {
      changes.push({line, reason:'identity or currency changed'})
      continue
    }
    const delta = (BigInt(b[6])-BigInt(a[6])) * (a[4]==='credit' ? -1n : 1n)
    if (!delta) continue
    const currency = a[5]
    changes.push({line, currency, minor:delta.toString(), reason:'amount'})
    const bucket = buckets.get(currency) ?? {up:0n, down:0n}
    if (delta>0n) bucket.up += delta
    else bucket.down -= delta
    buckets.set(currency,bucket)
  }
  const offsets = []
  for (const [currency,{up,down}] of buckets) {
    if (up && down) offsets.push({currency, cancelledMinor:String(up<down?up:down), netMinor:String(up-down)})
  }
  return {changes, offsets, needsReview:summary.needsReview || changes.length>0}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const make = (line,type,amount,currency='USD') => ({
    line,row:['A',line,'V1',line,type,currency,String(amount)]
  })
  const source = [make('81','invoice',20000),make('82','credit',5000)]
  const changed = [make('81','invoice',22500),make('82','credit',7500)]
  const report = compareLines(source,changed.toReversed())
  assert.deepEqual(report.offsets,[{currency:'USD',cancelledMinor:'2500',netMinor:'0'}])
  assert.equal(report.needsReview,true)
  assert.equal(compareLines(source,source.toReversed()).needsReview,false)
  assert.equal(compareLines(source,changed.slice(1)).changes[0].reason,'missing')
  assert.equal(compareLines(source,[changed[0],make('82','credit',7500,'EUR')]).offsets.length,0)
  assert.throws(()=>compareLines(source,[...changed,changed[0]]),/line ID/)
  assert.equal(compareLines(source,[changed[0],make('82','credit',7400)]).offsets[0].netMinor,'100')
  console.log(JSON.stringify(report,null,2))
}
