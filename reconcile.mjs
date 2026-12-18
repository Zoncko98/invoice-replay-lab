// Synthetic batch model. Input fields are strings, amount is unsigned minor units.
import assert from 'node:assert/strict'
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
const a=['A','77','V1','007','invoice','USD','1200']
const credit=['A','78','V1','007','credit','USD','200']
const batch=[a,a,credit,credit.with(5,'EUR').with(1,'79'),a.with(3,'7').with(1,'80'),a.with(1,'')]
assert.deepEqual(reconcile(batch),{disposition:['clean','replay','clean','clean','clean','invalid'],totals:{USD:2200n,EUR:-200n}})
assert.deepEqual(reconcile([a,a,a.with(6,'1250'),a.with(0,'B')]),{disposition:['conflict','conflict','conflict','clean'],totals:{USD:1200n}})
assert.deepEqual(reconcile([a,a.with(1,'88'),credit.with(6,'-200')]),{disposition:['review','review','invalid'],totals:{}})
assert.deepEqual(reconcile([a,a.with(2,'V2').with(1,'88')]).totals,{USD:2400n})
assert.deepEqual(reconcile(batch.toReversed()).totals,reconcile(batch).totals)
console.log('Five batch checks passed')
