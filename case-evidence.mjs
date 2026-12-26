// Synthetic case-to-receipt regressions for the two pinned Knolo teaching packs.
// These expected queries, pin values and object IDs belong to the caller, not the receipt.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

const root = dirname(fileURLToPath(import.meta.url))
const bin = (pkg, name) => join(root, 'node_modules', '@knolo', pkg, 'bin', name + '.mjs')
const cli = (...args) => JSON.parse(execFileSync(process.execPath, [bin('cli','knolo'), 'receipt', ...args], {encoding:'utf8',stdio:'pipe',timeout:15000}))
const cases = [
 {name:'invoice',folder:root,pin:{byteSha256:'a2cda8c3aa1d59134c2b1012de688eadbd3fc0683f949b06fd2ae16d669a4f30',stateRoot:'sha256-e71ad8d67cd27448436e186a257dc92ffec69e715fffd1864906581340ca9226'},
  rules:[
   ['import replay','R1.','sha256-a62ecd9834889846f346066444b2f59716fa25a2f6eb067a83e470a92dc8853e',558],
   ['supplier collision','R2.','sha256-4f85baea75d41bc915e12c9169b787906b46e2939aa8975e4ff97470ec38e0e0',625],
   ['credit memo sign','R3.','sha256-cb8b0559bec3ccc348868f94d2f7df45a1f795ed596867ecbd8eda83eff01188',598],
   ['row conservation','R4.','sha256-da85c9d53a67155869cf4c2c8e2ea7227ebf5a5baf06343da09b47bde9126942',577],
   ['cobalt blizzard',null,null,0]
  ]},
 {name:'roller',folder:join(root,'maintenance'),pin:{byteSha256:'0f95c66ff96c13816b7da2ed1c9726e721ddbdcc58958424890ea6557cbb803f',stateRoot:'sha256-8fe4778c3be1f532984af935b1f3a287b0fee51879043f14dcc31aa02bb77ef4'},
  rules:[
   ['serial carryover','M1.','sha256-6d1ab6dc609e3094cdcae111904b84163356255134f26b937afc3599751408a5',437],
   ['service window','M2.','sha256-16137ec355dc424402bfd768a2260ef53bfc53a91bb65f5aeb84d112fd9a6a1c',337],
   ['calendar cutoff','M3.','sha256-c9d61f1d1a81ae59d96709ad3d0e009d20dac7df9839a4f75898b3cc62b6504a',302],
   ['meter discontinuity','M4.','sha256-7e17872a70c2c10fba7a8e704cc1c86f6a28ac54660045babaec50d632969324',370],
   ['cobalt blizzard',null,null,0]
  ]}
]
function bindCase(bundle, pack, rule) {
 const [query,,objectId,end] = rule
 assert.equal(bundle.type,'openclaw-knolo-query-v1','wrong receipt type')
 assert.deepEqual(bundle.pack,pack.pin,'wrong pack')
 assert.equal(bundle.principal,'box:reader','wrong principal')
 const r=bundle.receipt
 assert.equal(r.query,query,'wrong query')
 assert.equal(r.authorization.decision,'allow','not authorized')
 assert.equal(r.hitCount,objectId?1:0,'wrong hit count')
 const expected=objectId?[{objectId,kind:'chunk'}]:[]
 assert.deepEqual(r.queryResult.hits,expected,'wrong query object')
 assert.deepEqual(r.authorization.allowedHits,expected,'wrong allowed object')
 assert.deepEqual(r.authorization.deniedHits,[],'unexpected denied object')
 assert.deepEqual(r.returned,objectId?[{objectId,start:0,end}]:[],'wrong evidence span')
}
async function capture(pack, home) {
 const dir=join(home,pack.name)
 const {mkdirSync}=await import('node:fs')
 mkdirSync(dir)
 const conf=join(dir,'mcp.json')
 const image=join(pack.folder,'files.v5')
 writeFileSync(conf,JSON.stringify({agentId:'box',auditDir:dir,mounts:[{id:'files',agents:['box'],principal:'box:reader',path:image,policyPath:join(pack.folder,'policy.json'),sha256:pack.pin.byteSha256,stateRoot:pack.pin.stateRoot}]}))
 const proc=spawn(process.execPath,[bin('mcp','knolo-mcp'),'--config',conf],{stdio:['pipe','pipe','inherit']})
 const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
 let id=0
 const timeout=setTimeout(()=>proc.kill(),45000)
 async function call(method,params,notify=false){
  const msg={jsonrpc:'2.0',method,params}
  if(!notify)msg.id=++id
  proc.stdin.write(JSON.stringify(msg)+'\n')
  if(notify)return
  const next=await lines.next()
  assert(!next.done,'MCP closed before reply')
  const res=JSON.parse(next.value)
  assert.equal(res.id,id)
  assert(!res.error && !res.result?.isError,JSON.stringify(res))
  return res.result
 }
 const output=[]
 try{
  await call('initialize',{protocolVersion:'2025-03-26',clientInfo:{name:'case-evidence',version:'1'},capabilities:{}})
  await call('notifications/initialized',{},true)
  for(const [index,rule] of pack.rules.entries()){
   const [query,marker,objectId,end]=rule
   const result=await call('tools/call',{name:'knolo_search',arguments:{mount:'files',query}})
   const data=result.structuredContent??JSON.parse(result.content[0].text)
   assert.equal(data.hits.length,objectId?1:0)
   if(objectId){
    assert.equal(data.hits[0].objectId,objectId)
    assert.equal(data.hits[0].start,0)
    assert.equal(data.hits[0].end,end)
    assert(data.hits[0].excerpt.includes(marker))
   }
   const path=join(dir,'case-'+index+'.json')
   cli('export',data.receipts[0].receiptId,'--config',conf,'--out',path)
   const verified=cli('verify',path,'--pack',image)
   assert.equal(verified.ok,true)
   const cited=cli('cite',path,'--pack',image)
   assert.deepEqual(cited.pack,pack.pin)
   const bundle=JSON.parse(readFileSync(path,'utf8'))
   bindCase(bundle,pack,rule)
   output.push({path,bundle,pack,rule})
  }
 } finally {clearTimeout(timeout);proc.kill()}
 return output
}
const home=mkdtempSync(join(tmpdir(),'knolo-case-evidence-'))
let positive=0,wrongCase=0,wrongPack=0,malformed=0
try{
 const entries=[]
 for(const pack of cases)entries.push(...await capture(pack,home))
 positive=entries.length
 for(const item of entries){
  for(const expected of entries.filter(x=>x.pack===item.pack && x!==item)){
   // Every source receipt independently passed the official CLI; only the caller's
   // exact case binding is under test here. Do not infer correctness from integrity.
   assert.throws(()=>bindCase(item.bundle,expected.pack,expected.rule),/wrong query/)
   wrongCase++
  }
  const other=cases.find(x=>x!==item.pack)
  assert.throws(()=>cli('verify',item.path,'--pack',join(other.folder,'files.v5')))
  wrongPack++
 }
 for(const pack of cases){
  const item=entries.find(x=>x.pack===pack),image=join(pack.folder,'files.v5')
  assert.throws(()=>cli('verify',join(home,'missing.json'),'--pack',image));malformed++
  const broken=join(home,pack.name+'-truncated.json')
  const bytes=readFileSync(item.path)
  writeFileSync(broken,bytes.subarray(0,Math.floor(bytes.length/2)))
  assert.throws(()=>cli('verify',broken,'--pack',image));malformed++
  const changed=join(home,pack.name+'-changed.v5')
  const img=readFileSync(image);img[img.length-1]^=1;writeFileSync(changed,img)
  assert.throws(()=>cli('verify',item.path,'--pack',changed));malformed++
 }
 console.log(JSON.stringify({verifiedAndBound:positive,validSamePackWrongCaseRejected:wrongCase,crossPackRejected:wrongPack,missingTruncatedOrChangedRejected:malformed},null,2))
} finally {rmSync(home,{recursive:true,force:true})}
