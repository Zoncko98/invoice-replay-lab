import assert from 'node:assert/strict'
import { readFileSync,writeFileSync,mkdtempSync,rmSync } from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {execFileSync,spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
const bin=n=>resolve("../node_modules/@knolo", n==="knolo"?"cli":"mcp","bin",n+".mjs")
const cli=(...args)=>execFileSync(process.execPath,[bin('knolo'), 'receipt',...args],{encoding:'utf8',stdio:'pipe'})
const dir=mkdtempSync(join(tmpdir(),'roller-'))
const pin=JSON.parse(readFileSync('cite.json')).pack
const conf=join(dir,'mcp.json')
writeFileSync(conf,JSON.stringify({agentId:'box',auditDir:dir,mounts:[{id:'files',agents:['box'],principal:'box:reader',path:resolve('files.v5'),policyPath:resolve('policy.json'),sha256:pin.byteSha256,stateRoot:pin.stateRoot}]}))
const proc=spawn(process.execPath,[bin('knolo-mcp'),'--config',conf],{stdio:['pipe','pipe','inherit']})
const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
let id=0
async function call(method,params,notify=false){
 const msg={jsonrpc:'2.0',method,params}
 if(!notify) msg.id=++id
 proc.stdin.write(JSON.stringify(msg)+'\n')
 if(notify)return
 const res=JSON.parse((await lines.next()).value)
 assert.equal(res.id,id)
 assert(!res.error && !res.result.isError,JSON.stringify(res))
 return res.result
}
const timer=setTimeout(()=>proc.kill(),30000)
try {
 for(const [action,file] of [['verify','verify.txt'],['cite','cite.json']]){
  assert.deepEqual(JSON.parse(cli(action,'receipt.json','--pack','files.v5')),JSON.parse(readFileSync(file)))
 }
 const bad=readFileSync('files.v5')
 bad[bad.length-1]^=1
 writeFileSync(join(dir,'bad.v5'),bad)
 assert.throws(()=>cli('verify','receipt.json','--pack',join(dir,'bad.v5')))
 await call('initialize',{protocolVersion:'2025-03-26',clientInfo:{name:'roller-lab',version:'1'},capabilities:{}})
 await call('notifications/initialized',{},true)
 for(const [query,expected] of [['serial carryover','M1.'],['service window','M2.'],['calendar cutoff','M3.'],['meter discontinuity','M4.'],['cobalt blizzard',null]]){
  const result=await call('tools/call',{name:'knolo_search',arguments:{mount:'files',query}})
  const data=result.structuredContent??JSON.parse(result.content[0].text)
  assert.equal(data.hits?.length,expected?1:0,JSON.stringify(data))
  if(expected) assert(JSON.stringify(data.hits).includes(expected),JSON.stringify(data))
  console.log(query,data.receipts[0].receiptId)
  const bundle=join(dir,'query.json')
  cli('export',data.receipts[0].receiptId,'--config',conf,'--out',bundle)
  const receipt=JSON.parse(readFileSync(bundle)).receipt
  assert.equal(receipt.query,query)
  assert.equal(receipt.hitCount,expected?1:0)
  assert.equal(JSON.parse(cli('verify',bundle,'--pack','files.v5')).ok,true)
  assert.deepEqual(JSON.parse(cli('cite',bundle,'--pack','files.v5')).pack,pin)
 }
} finally {clearTimeout(timer);proc.kill();rmSync(dir,{recursive:true,force:true})}
