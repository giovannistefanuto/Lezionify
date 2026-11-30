import {readFileSync,writeFileSync,existsSync,mkdirSync,openSync,closeSync,unlinkSync,readdirSync,renameSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {parseEnv} from 'node:util'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {integrityRuntime,translationBody,benchmarkRequest,promptConstant} from './backup_notes_benchmark.mjs'
const root=resolve(fileURLToPath(new URL('..',import.meta.url))), artifactRoot=join(root,'local-artifacts/backup-notes-benchmark')
const sha=value=>createHash('sha256').update(value).digest('hex')
const json=path=>JSON.parse(readFileSync(path,'utf8'))
const save=(path,value)=>{writeFileSync(path+'.tmp',JSON.stringify(value,null,2));renameSync(path+'.tmp',path)}
export function priorRisk(directory) {
 let total=0
 for(const name of readdirSync(directory).filter(n=>n.endsWith('.attempt.json'))){
  const result=join(directory,name.replace('.attempt.json','.json'))
  total+=existsSync(result)?json(result).costUsdWithoutCacheDiscount:json(join(directory,name)).reservationUsd
 }
 return total
}
export async function main(args=process.argv.slice(2)){
 if(args.some(a=>a!=='--live'))throw new Error('invalid_args')
 const input=join(artifactRoot,'mistral-20261130-v2'), directory=join(artifactRoot,'mistral-low-20261130')
 if(existsSync(join(input,'runner.lock')))throw new Error('wait_for_high_run_completion')
 const cases=['bellman','dlt','cpp'].map(id=>{const r=json(join(input,id+'-notes.json'));if(!r.valid||!r.complete)throw new Error('validated_notes_required');return{id,text:r.text,sourceHash:sha(r.text)}})
 const instruction=promptConstant('TRANSLATION_SYSTEM_INSTRUCTION')
 const priorUsd=priorRisk(join(artifactRoot,'mistral-20261130'))+priorRisk(input)
 mkdirSync(directory,{recursive:true})
 const runtime=await integrityRuntime(directory)
 // Production batching is used only for the distinct whole-document stress test.
 const batchFile=join(directory,'partition-runtime.mjs')
 await build({stdin:{contents:"export {partitionTranslationDocument} from './electron/main/ai/translationDocument'",resolveDir:root},bundle:true,platform:'node',format:'esm',packages:'external',outfile:batchFile,logLevel:'silent'})
 const {partitionTranslationDocument}=await import(pathToFileURL(batchFile))
 const unit=cases.map(c=>c.text).join('\n\n')
 const whole=Array.from({length:3},(_,i)=>'# Parte sintetica '+(i+1)+'\n\n'+unit).join('\n\n')
 cases.push({id:'whole',text:whole,sourceHash:sha(whole)})
 const signature=sha(readFileSync(fileURLToPath(import.meta.url))+readFileSync(join(root,'tools/backup_notes_benchmark.mjs'))+JSON.stringify(cases)+instruction+readFileSync(join(directory,'integrity-runtime.mjs'))+readFileSync(batchFile))
 if(!args.includes('--live')){console.log(JSON.stringify({dryRun:true,cases:cases.length,wholeDocumentChars:whole.length,reasoning:'low',priorUsd,budgetUsd:1,signature}));return}
 const key=parseEnv(readFileSync(join(root,'.env.mistral-test'),'utf8').replace(/^\uFEFF/,'')).MISTRAL_API_KEY?.trim()
 if(!key)throw new Error('key_missing')
 const lockPath=join(directory,'runner.lock'),lock=openSync(lockPath,'wx')
 try{
  writeFileSync(lock,String(process.pid))
  const manifestPath=join(directory,'manifest.json')
  if(existsSync(manifestPath)&&json(manifestPath).signature!==signature)throw new Error('configuration_changed')
  save(manifestPath,{signature,instruction,priorUsd,budgetUsd:1,reasoning:'low',sources:cases.map(({text,...c})=>c),at:new Date().toISOString()})
  let charged=priorUsd
  const summary=[]
  for(const c of cases){
   // Saved random placeholders are required for conservative resume.
   const planPath=join(directory,c.id+'-plan.json')
   let envelope,plan
   if(existsSync(planPath)){({envelope,plan}=json(planPath))}
   else{envelope=runtime.prepareTranslation(c.text);plan=runtime.prepareTranslationDocument(envelope);save(planPath,{envelope,plan})}
   const batches=c.id==='whole'?partitionTranslationDocument(plan):[plan]
   const restored={};let valid=true,cost=0,networkElapsedMs=0
   for(const [i,batch] of batches.entries()){
    const path=join(directory,`${c.id}-${i}.json`),attemptPath=join(directory,`${c.id}-${i}.attempt.json`)
    let result
    if(existsSync(path)){result=json(path)}
    else{
     if(existsSync(attemptPath))throw new Error('ambiguous_attempt_no_resend')
     const body={...translationBody(batch,instruction),reasoning_effort:'low'}
     if(c.id==='whole')body.messages[0].content+='\nCOMPLETE SOURCE FOR CONTEXT ONLY; translate only the JSON keys supplied in the user message:\n'+c.text
     const reservationUsd=((Buffer.byteLength(JSON.stringify(body.messages))+1024)*.7+body.max_tokens*2.1)/1e6
     if(charged+reservationUsd>1)throw new Error('budget_exceeded')
     save(attemptPath,{at:new Date().toISOString(),requestHash:sha(JSON.stringify(body)),reservationUsd})
     const before=performance.now()
     try{result={...await benchmarkRequest(body,key),elapsedMs:performance.now()-before}}
     catch(error){save(attemptPath,{state:'failed_or_unknown',category:error.message,reservationUsd});throw error}
     save(path,result)
    }
    charged+=result.costUsdWithoutCacheDiscount;cost+=result.costUsdWithoutCacheDiscount;networkElapsedMs+=result.elapsedMs
    if(!result.complete||result.actualModel!=='mistral-large-4-0'){valid=false;continue}
    try{
     const values=runtime.readTranslationDocument(batch,result.text)
     for(const [key,section]of Object.entries(batch))restored[key]=runtime.restoreDocumentSection(section,values[key])
    }catch{valid=false}
    console.log(JSON.stringify({id:c.id,batch:i,complete:result.complete,seconds:result.elapsedMs/1000,costUsd:result.costUsdWithoutCacheDiscount}))
   }
   let restoredMarkdown=null
   if(valid)try{restoredMarkdown=runtime.validateTranslationResponse(envelope,JSON.stringify(restored),'STOP')}catch{valid=false}
   const row={id:c.id,valid,batches:batches.length,elapsedMs:networkElapsedMs,costUsd:cost,sourceHash:c.sourceHash,restoredMarkdown}
   save(join(directory,c.id+'-validated.json'),row);summary.push({...row,restoredMarkdown:undefined})
  }
  save(join(directory,'summary.json'),{summary,totalCostUsdWithPriorReservation:charged,priorUsd,budgetUsd:1})
 }finally{closeSync(lock);unlinkSync(lockPath)}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(JSON.stringify({error:/^[a-z0-9_]+$/.test(e.message)?e.message:'local_or_provider_error_sanitized'}));process.exitCode=1})
