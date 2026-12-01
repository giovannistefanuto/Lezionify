// Hidden isolated harness: reads stored keys, never opens the app or writes its library.
const {app,safeStorage}=require('electron')
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const {GoogleGenAI}=require('@google/genai')
const root=path.resolve(__dirname,'..')
const directory=path.join(root,process.argv.includes('--flash-notes')?'local-artifacts/backup-notes-benchmark/gemini-flash38-notes-20261130':'local-artifacts/backup-notes-benchmark/gemini-hydrogen-20261130')
const isolatedProfile=path.join(directory,'electron-profile')
require('./backup_gemini_profile.cjs').prepareProfile(path.join(app.getPath('appData'),'lezionify'),isolatedProfile)
app.setPath('userData',isolatedProfile)
let phase='module_import'
app.whenReady().then(async()=>{
 const {parseResponse,reservation,save}=await import(pathToFileURL(path.join(__dirname,'backup_gemini_benchmark.mjs')))
 phase='manifest_read'
 const credentialCheck=process.argv.includes('--credential-check')
 const manifest=credentialCheck?null:JSON.parse(fs.readFileSync(path.join(directory,'manifest.json'),'utf8'))
 const configuration=manifest?.configuration
 const lockPath=path.join(directory,'runner.lock'),lock=fs.openSync(lockPath,'wx')
 try{
  fs.writeFileSync(lock,String(process.pid))
  phase='settings_read'
  const settings=JSON.parse(fs.readFileSync(path.join(app.getPath('appData'),'lezionify/library/settings.json'),'utf8'))
  const stored=settings.apiKeys?.length?settings.apiKeys:[settings.apiKey]
  const selected=stored[settings.activeKeyIndex??0]??stored[0]
  if(!selected)throw new Error('configured_key_missing')
  if(settings.keysEncrypted&&!safeStorage.isEncryptionAvailable())throw new Error('secure_storage_unavailable')
  phase='credential_decrypt'
  const key=(settings.keysEncrypted?safeStorage.decryptString(Buffer.from(selected,'base64')):String(selected)).trim()
  if(credentialCheck){console.log(JSON.stringify({credentialCheck:true,usable:true}));app.quit();return}
  phase='client_creation'
  const client=new GoogleGenAI({apiKey:key,httpOptions:{timeout:180000,retryOptions:{attempts:1}}})
  let charged=manifest.priorRiskUsd
  phase='requests'
  for(const job of manifest.jobs){
   const resultPath=path.join(directory,`${job.id}-${job.stage}.json`)
   const attemptPath=path.join(directory,`${job.id}-${job.stage}.attempt.json`)
   const reserved=reservation(job,manifest.rates)
   if(fs.existsSync(resultPath)){
    const r=JSON.parse(fs.readFileSync(resultPath,'utf8'));charged+=r.costUsdWithoutCacheDiscount??reserved;continue
   }
   if(fs.existsSync(attemptPath))throw new Error('ambiguous_attempt_no_resend')
   if(charged+reserved>configuration.budgetUsd){save(resultPath,{id:job.id,stage:job.stage,text:'',complete:false,valid:false,usage:null,costUsdWithoutCacheDiscount:0,errorCategory:'budget_not_sent'});continue}
   save(attemptPath,{state:'started',reservationUsd:reserved,at:new Date().toISOString(),requestedModel:configuration.model})
   const before=performance.now()
   let result
   try{
    const config={systemInstruction:job.systemInstruction,temperature:configuration.temperature,maxOutputTokens:job.maxOutputTokens,thinkingConfig:{thinkingLevel:job.thinkingLevel},abortSignal:AbortSignal.timeout(180000)}
    if(job.stage==='translation')config.responseMimeType='application/json'
    const response=await client.models.generateContent({model:configuration.model,contents:job.contents,config})
    result={...parseResponse(response,manifest.rates),requestedModel:configuration.model,thinkingLevel:job.thinkingLevel,maxOutputTokens:job.maxOutputTokens,elapsedMs:performance.now()-before,at:new Date().toISOString(),id:job.id,stage:job.stage}
   }catch(error){
    const status=Number.isInteger(error?.status)?error.status:null
    result={id:job.id,stage:job.stage,text:'',complete:false,finishReason:null,actualModel:null,usage:null,costUsdWithoutCacheDiscount:null,errorCategory:status?`http_${status}`:'network_or_timeout',elapsedMs:performance.now()-before,at:new Date().toISOString()}
   }
   if(result.usage&&result.usage.completionTokens+result.usage.thoughtsTokens>job.maxOutputTokens)result.budgetContractExceeded=true
   save(resultPath,result);charged+=result.costUsdWithoutCacheDiscount??reserved
   save(attemptPath,{state:'response_saved',complete:result.complete,reservationUsd:reserved})
   console.log(JSON.stringify({id:job.id,stage:job.stage,complete:result.complete,actualModel:result.actualModel,seconds:result.elapsedMs/1000,costUsd:result.costUsdWithoutCacheDiscount,errorCategory:result.errorCategory??null}))
   if(result.budgetContractExceeded)throw new Error('output_budget_contract_exceeded')
  }
 }finally{fs.closeSync(lock);fs.unlinkSync(lockPath)}
 app.quit()
}).catch(error=>{console.error(JSON.stringify({phase,errorName:error.name,errorCode:error.code??null,error:/^[a-z0-9_]+$/.test(error.message)?error.message:'isolated_harness_error_sanitized'}));app.exit(1)})
