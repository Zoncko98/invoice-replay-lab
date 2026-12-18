// Synthetic batch model. Input fields are strings, amount is unsigned minor units.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
export function reconcile(rows){
 const disposition=Array(rows.length).fill('invalid'), events=new Map(), bills=new Map()
 const group=(map,key,i)=>{const k=JSON.stringify(key);if(!map.has(k))map.set(k,[]);map.get(k).push(i)}
 rows.forEach((row,i)=>{
  if(!Array.isArray(row)||row.length!==7||!row.every(v=>typeof v==='string'&&v.trim()===v&&v.length))return
  const [source,id,,,type,currency,amount]=row
  if(!['invoice','credit'].includes(type)||!/^[A-Z]{3}$/.test(currency)||!/^([1-9][0-9]*)$/.test(amount))return
  group(events,[source,id],i)
 })
 for(const ids of events.values()){
  const i=ids[0], [,,supplier,ref,type,currency]=rows[i]
  if(ids.some(j=>JSON.stringify(rows[j])!==JSON.stringify(rows[i]))){
   ids.forEach(j=>disposition[j]='conflict')
   continue
  }
  ids.slice(1).forEach(j=>disposition[j]='replay')
  group(bills,[supplier,type,ref,currency],i)
 }
 for(const ids of bills.values()) for(const i of ids) disposition[i]=ids.length===1?'clean':'review'
 const totals={}
 disposition.forEach((d,i)=>{
  if(d!=='clean')return
  const [,,,,type,currency,amount]=rows[i]
  totals[currency]=(totals[currency]??0n)+(type==='credit'?-1n:1n)*BigInt(amount)
 })
 return {disposition,totals}
}
// R4: retain the full signed import, even when the payable subtotal is unknown.
// Use independent controls from the export (all valid rows, including repeats).
export function tieOut(rows, controls) {
 const {disposition, totals} = reconcile(rows)
 const counts = {invalid:0, conflict:0, replay:0, review:0, clean:0}
 const currencies = {}
 const trace = []
 for (const [index, row] of rows.entries()) {
  const status = disposition[index]
  counts[status]++
  const record = {row:index+1, status}
  trace.push(record)
  if (status === 'invalid') continue
  const [,,,,type, currency, amount] = row
  const signed = BigInt(amount) * (type === 'credit' ? -1n : 1n)
  const ledger = currencies[currency] ??= {raw:0n, clean:0n, replay:0n, conflict:0n, review:0n}
  ledger.raw += signed
  ledger[status] += signed
  Object.assign(record, {currency, minor:signed.toString()})
 }
 assert.equal(Object.values(counts).reduce((a,b)=>a+b,0), rows.length)
 const raw = {}
 for (const [currency, ledger] of Object.entries(currencies)) {
  const {raw:sum, clean, replay, conflict, review} = ledger
  assert.equal(sum, clean + replay + conflict + review)
  assert.equal(clean, totals[currency] ?? 0n)
  for (const k of Object.keys(ledger)) ledger[k] = ledger[k].toString()
  raw[currency] = ledger.raw
 }
 if (controls !== undefined) {
  assert.equal(controls.rowCount, rows.length, 'Export row count mismatch')
  assert.deepEqual(raw, controls.raw, 'Export currency totals mismatch')
 }
 return {counts, currencies, trace, controlsChecked:controls !== undefined,
  needsReview:counts.invalid + counts.conflict + counts.review > 0}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 const a=['A','77','V1','007','invoice','USD','1200']
 const credit=['A','78','V1','007','credit','USD','200']
 const batch=[a,a,credit,credit.with(5,'EUR').with(1,'79'),a.with(3,'7').with(1,'80'),a.with(1,'')]
 assert.deepEqual(reconcile(batch),{disposition:['clean','replay','clean','clean','clean','invalid'],totals:{USD:2200n,EUR:-200n}})
 assert.deepEqual(reconcile([a,a,a.with(6,'1250'),a.with(0,'B')]),{disposition:['conflict','conflict','conflict','clean'],totals:{USD:1200n}})
 assert.deepEqual(reconcile([a,a.with(1,'88'),credit.with(6,'-200')]),{disposition:['review','review','invalid'],totals:{}})
 assert.deepEqual(reconcile([a,a.with(2,'V2').with(1,'88')]).totals,{USD:2400n})
 assert.deepEqual(reconcile(batch.toReversed()).totals,reconcile(batch).totals)
 console.log('Five batch checks passed')

 const late = a.with(6,'1250')
 const eur = credit.with(5,'EUR')
 const mixed = [a,a,late,eur,eur,a.with(1,'81'),a.with(1,'82'),null]
 const control = {rowCount:8,raw:{USD:'6050',EUR:'-400'}}
 const report = tieOut(mixed,control)
 assert.deepEqual(report.counts,{invalid:1, conflict:3, replay:1, review:2, clean:1})
 assert.deepEqual(report.currencies.USD,{raw:'6050',clean:'0',conflict:'3650',review:'2400',replay:'0'})
 assert.deepEqual(report.currencies.EUR,{raw:'-400',clean:'-200',conflict:'0',review:'0',replay:'-200'})
 assert.deepEqual(report.trace[7],{row:8,status:'invalid'})
 assert.equal(report.needsReview,true)
 assert.equal(report.controlsChecked,true)
 assert.deepEqual(tieOut(mixed.toReversed(),control).currencies,report.currencies)
 assert.throws(()=>tieOut(mixed.slice(0,-1),control),/row count mismatch/)
 assert.throws(()=>tieOut(mixed.with(2,late.with(6,'1251')),control),/currency totals mismatch/)
 assert.throws(()=>tieOut(mixed,{...control,raw:{USD:'5650'}}),/currency totals mismatch/)
 assert.equal(tieOut([a.with(6,'9007199254740993')]).currencies.USD.clean,'9007199254740993')
 assert.equal(tieOut([a,credit.with(6,'1200')]).currencies.USD.raw,'0')
 assert.deepEqual(tieOut([]).trace,[])
 assert.equal(tieOut([]).controlsChecked,false)
 console.log('R4 controls passed')
 if (process.argv.includes('--demo')) console.log(JSON.stringify(report,null,2))
}
