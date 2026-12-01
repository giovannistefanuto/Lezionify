import {readFileSync,writeFileSync,existsSync,mkdirSync,renameSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {createRequire} from 'node:module'
import {cases,translationBody,integrityRuntime,restoreTranslation} from './backup_notes_benchmark.mjs'
const root=resolve(fileURLToPath(new URL('..',import.meta.url)))
export const directory=join(root,'local-artifacts/backup-notes-benchmark/gemini-hydrogen-20261130')
export const rates=Object.freeze({inputPerMillion:1.5,outputPerMillion:7.5,source:'https://aistudio.google.com/docs/pricing#gemini-4-hydrogen',date:'2026-11-30'})
export const configuration=Object.freeze({model:'gemini-4-hydrogen',temperature:.2,retryAttempts:1,budgetUsd:1})
const sha=value=>createHash('sha256').update(value).digest('hex')
const json=path=>JSON.parse(readFileSync(path,'utf8'))
export const save=(path,value)=>{writeFileSync(path+'.tmp',JSON.stringify(value,null,2));renameSync(path+'.tmp',path)}
export function reservation(body,pricing=rates){return ((Buffer.byteLength(body.systemInstruction+body.contents)+1024)*pricing.inputPerMillion+body.maxOutputTokens*pricing.outputPerMillion)/1e6}
export function parseResponse(response,pricing=rates){
 const candidate=response.candidates?.[0]
 const parts=candidate?.content?.parts??[]
 const text=parts.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('')
 const u=response.usageMetadata
 const input=u?.promptTokenCount,output=u?.candidatesTokenCount,thoughts=u?.thoughtsTokenCount??0
 const validUsage=Number.isInteger(input)&&input>=0&&Number.isInteger(output)&&output>=0&&Number.isInteger(thoughts)&&thoughts>=0
 return{text,finishReason:candidate?.finishReason??null,complete:candidate?.finishReason==='STOP'&&!!text.trim(),actualModel:response.modelVersion??null,
  usage:validUsage?{promptTokens:input,completionTokens:output,thoughtsTokens:thoughts,totalTokens:u.totalTokenCount??null}:null,
  costUsdWithoutCacheDiscount:validUsage?(input*pricing.inputPerMillion+(output+thoughts)*pricing.outputPerMillion)/1e6:null}
}
export function jobsFromSources(sources,prompts,plans){
 return sources.flatMap(c=>{
  const {envelope,plan}=plans[c.id]
  const translation=translationBody(plan,prompts.translation)
  return [{id:c.id,stage:'notes',systemInstruction:prompts.notes,contents:c.text,maxOutputTokens:8192,thinkingLevel:'HIGH'},
   {id:c.id,stage:'translation',systemInstruction:translation.messages[0].content,contents:translation.messages[1].content,maxOutputTokens:16384,thinkingLevel:'LOW',envelope,plan}]
 })
}
export async function main(args=process.argv.slice(2)){
 const credentialCheck=args.includes('--credential-check')
 const flashNotes=args.includes('--flash-notes')
 const selectedConfiguration={...configuration,model:flashNotes?'gemini-3.8-flash':configuration.model}
 const selectedRates=flashNotes?{inputPerMillion:.75,outputPerMillion:3.75,source:'https://aistudio.google.com/docs/pricing#gemini-3.8-flash',date:'2026-11-30'}:rates
 const runDirectory=flashNotes?join(root,'local-artifacts/backup-notes-benchmark/gemini-flash38-notes-20261130'):directory
 if(args.some(a=>!['--live','--credential-check','--flash-notes'].includes(a)))throw new Error('invalid_args')
 const base=join(root,'local-artifacts/backup-notes-benchmark')
 const high=json(join(base,'mistral-20261130-v2/manifest.json'))
 const low=json(join(base,'mistral-low-20261130/summary.json'))
 const plans=Object.fromEntries(cases.map(c=>[c.id,json(join(base,`mistral-low-20261130/${c.id}-plan.json`))]))
 const jobs=jobsFromSources(cases,high.prompts,plans).filter(j=>!flashNotes||j.stage==='notes')
 const priorRiskUsd=low.totalCostUsdWithPriorReservation+(flashNotes?json(join(directory,'manifest.json')).maximumReservationUsd:0)
 const maximumReservationUsd=jobs.reduce((n,j)=>n+reservation(j,selectedRates),0)
 if(!flashNotes&&priorRiskUsd+maximumReservationUsd>configuration.budgetUsd)throw new Error('aggregate_budget_exceeded_before_sending')
 mkdirSync(runDirectory,{recursive:true})
 const signature=sha(JSON.stringify({jobs,rates:selectedRates,configuration:selectedConfiguration,priorRiskUsd})+readFileSync(fileURLToPath(import.meta.url))+readFileSync(join(root,'tools/backup_gemini_benchmark.electron.cjs'))+readFileSync(join(root,'tools/backup_gemini_profile.cjs')))
 const manifest={signature,configuration:selectedConfiguration,rates:selectedRates,priorRiskUsd,maximumReservationUsd,synthetic:true,at:new Date().toISOString(),jobs}
 if(!args.includes('--live')&&!credentialCheck){console.log(JSON.stringify({dryRun:true,requests:jobs.length,model:selectedConfiguration.model,priorRiskUsd,maximumReservationUsd,progressiveBudget:flashNotes,maximumTotalUsd:priorRiskUsd+maximumReservationUsd,budgetUsd:configuration.budgetUsd,signature}));return}
 const manifestPath=join(runDirectory,'manifest.json')
 if(!credentialCheck&&existsSync(manifestPath)&&json(manifestPath).signature!==signature)throw new Error('configuration_changed')
 if(!credentialCheck&&!existsSync(manifestPath))save(manifestPath,manifest)
 const require=createRequire(import.meta.url)
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE
 const child=spawn(require('electron'),[join(root,'tools/backup_gemini_benchmark.electron.cjs'),...(credentialCheck?['--credential-check']:[]),...(flashNotes?['--flash-notes']:[])],{windowsHide:true,stdio:'inherit',env})
 const stop=()=>child.kill('SIGINT')
 process.once('SIGINT',stop);process.once('SIGTERM',stop)
 const code=await new Promise((res,rej)=>{child.once('exit',res);child.once('error',()=>rej(new Error('electron_launch_failed')))})
 process.off('SIGINT',stop);process.off('SIGTERM',stop)
 if(code!==0)throw new Error(credentialCheck?'credential_check_failed':'gemini_run_incomplete_inspect_saved_attempts')
 if(credentialCheck)return
 const runtime=await integrityRuntime(runDirectory)
 const results=[]
 for(const job of jobs){
  const path=join(runDirectory,`${job.id}-${job.stage}.json`),r=json(path)
  r.valid=false
  if(r.complete){try{
   if(job.stage==='translation'){r.restoredMarkdown=restoreTranslation(runtime,job.envelope,job.plan,r.text);r.valid=true}
   else r.valid=/^### /m.test(r.text)&&!/^#{1,2} /m.test(r.text)
  }catch{/* Keep invalid responses without repair or resend. */}}
  save(path,r);results.push(r)
 }
 save(join(runDirectory,'summary.json'),{completed:results.length,valid:results.filter(r=>r.valid).length,actualModels:[...new Set(results.map(r=>r.actualModel))],priorRiskUsd,costUsdKnown:results.reduce((n,r)=>n+(r.costUsdWithoutCacheDiscount??0),0),unknownCharges:results.filter(r=>r.costUsdWithoutCacheDiscount===null).length,results:results.map(({text,restoredMarkdown,...r})=>r)})
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(JSON.stringify({error:/^[a-z0-9_]+$/.test(e.message)?e.message:'local_configuration_error_sanitized'}));process.exitCode=1})
