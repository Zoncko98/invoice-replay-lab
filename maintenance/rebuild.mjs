import {writeFileSync,mkdtempSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
const output=mkdtempSync(join(tmpdir(),'roller-build-'))
const file=join(output,'box.json')
writeFileSync(file,JSON.stringify({output,grokHome:output,agents:['box'],scopes:{files:{roots:[resolve('rules')]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}}}))
execFileSync(process.execPath,['../node_modules/@knolo/box/bin/knolo-box.mjs','build','--config',file],{stdio:'inherit'})
console.log('Independent build:',output)
