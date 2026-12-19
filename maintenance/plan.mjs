import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const count = n => Number.isSafeInteger(n) && n >= 0
const day = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d

// One fictional print roller, one host, a fixed ordered queue of whole jobs.
export function plan(record, jobs) {
  const hold = {status:'records', accepted:0, remaining:null}
  if (!record || !Array.isArray(jobs)) return hold
  const {serial, installed, prior, baseline, meter, limit, asOf, due} = record
  if (typeof serial !== 'string' || !serial.trim() || serial !== installed ||
      ![prior,baseline,meter,limit].every(count) || !limit || meter < baseline ||
      !day(asOf) || !day(due)) return hold
  let last = asOf
  for (const job of jobs) {
    if (!job || !count(job.size) || !job.size || !day(job.day) || job.day < last) return hold
    last = job.day
  }
  const run = meter - baseline
  if (prior > limit || run > limit - prior) return {status:'overdue', accepted:0, remaining:0}
  let remaining = limit - prior - run
  let accepted = 0
  const stop = status => ({status, accepted, remaining})
  if (asOf >= due) return stop('calendar')
  if (remaining === 0) return stop('change now')
  for (const job of jobs) {
    if (job.day >= due) return stop('calendar')
    if (job.size > remaining) return stop('before job')
    remaining -= job.size
    accepted++
    if (remaining === 0) return stop('change now')
  }
  return stop('fits')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const record = {serial:'R17',installed:'R17',prior:940,baseline:5000,meter:5035,
    limit:1000,asOf:'2030-04-01',due:'2030-04-04'}
  const job = (size,day=record.asOf) => ({size,day})
  const result = plan(record,[job(16),job(10),job(1)])
  assert.deepEqual(result,{accepted:1,remaining:9,status:'before job'})
  assert.deepEqual(plan(record,[job(25)]),{accepted:1,remaining:0,status:'change now'})
  assert.equal(plan(record,[job(1,record.due)]).status,'calendar')
  assert.equal(plan({...record,meter:5061},[]).status,'overdue')
  for (const change of [{prior:null},{baseline:null},{installed:'R18'},{meter:4999},
    {limit:0},{prior:1.5},{due:'2030-02-30'},{meter:2**53}])
    assert.equal(plan({...record,...change},[]).status,'records')
  for (const jobs of [[job(0)],[job(1,'2030-04-02'),job(1)],[job(1,'2030-03-31')]])
    assert.equal(plan(record,jobs).status,'records')
  // Moving a roller to a different meter origin cannot renew its lifetime.
  let checks = 0
  for (let origin=0;origin<=10000;origin+=1000) {
    for (let size=1;size<=30;size++) {
      const out = plan({...record,baseline:origin,meter:origin+35},[job(size)])
      assert.equal(out.accepted,Number(size<=25))
      assert.equal(out.remaining,size<=25?25-size:25)
      assert.equal(out.status,size===25?'change now':size>25?'before job':'fits')
      checks++
    }
  }
  console.log(result, checks, 'meter and job combinations passed')
}
