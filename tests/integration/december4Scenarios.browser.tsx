import { runDecember6Scenarios } from './december6Scenarios.browser'
import React, { act } from 'react'
import type { Root } from 'react-dom/client'
import App from '../../src/App'
import { SessionDialog } from '../../src/components/sessione/SessionDialog'
import { SessionNotes } from '../../src/components/sessione/SessionNotes'
import { LectureRecovery } from '../../src/components/LectureRecovery'
import { StudyHistoryOverview } from '../../src/components/StudyHistoryOverview'
import { DeviceNotices } from '../../src/components/DeviceNotices'
import type { Lecture } from '../../shared/archive'

declare const require: any
export async function runDecember4Scenarios(root: Root, api: any) {
  const previous = {...api}, ipc = require('electron').ipcRenderer
  const check = (v: unknown, message: string) => { if (!v) throw new Error(message) }
  const render = (node: React.ReactNode) => act(async () => root.render(node))
  const wait = (ms=80) => act(async () => { await new Promise(resolve=>setTimeout(resolve,ms)) })
  const click = async (node: Element | undefined | null) => { check(node,'Control missing'); await act(async()=> (node as HTMLElement).click()); await wait() }
  const button = (text: string) => [...document.querySelectorAll('button')].find(item=>item.textContent?.includes(text))
  const type = async (field: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    await act(async()=> { Object.getOwnPropertyDescriptor(field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,'value')!.set!.call(field,value); field.dispatchEvent(new Event('input',{bubbles:true})) })
  }
  const style = document.createElement('style'); style.textContent=await ipc.invoke('video-import-styles'); document.head.append(style)
  let sessionNotes: any = {todos:[],notes:'',updatedAt:new Date().toISOString()}, memo: any = {todos:[],notes:'Memo indipendente',updatedAt:new Date().toISOString()}
  let emitted: any
  Object.assign(api, {
    getSessionNotes: async()=>structuredClone(sessionNotes), saveSessionNotes: async(value:any)=>{sessionNotes=structuredClone(value)},
    getScratchpad: async()=>structuredClone(memo),saveScratchpad:async(value:any)=>{memo=structuredClone(value)},
    getSettings: async()=>({apiKey:'',apiKeys:[],apiKeyQuotaGroups:[],model:'gemini-3.6-flash',activeKeyIndex:0,autoRotateOnQuota:true,autoProcessOnImport:false,courses:{},courseConfigs:{}}),
    listLectures:async()=>[],scanAndSyncLibrary:async()=>[],getArchivedCourseCodes:async()=>[],getCourseStats:async()=>[],
    getArchivePipelineStatus:async()=>({runId:'test',status:'idle',tasks:[]}),onArchivePipelineProgress:()=>()=>{},
    sessione:{state:async()=>({version:1,revision:0,sessions:[],activeSessionId:null,commands:[]})},
    detectUsbRecorder:async()=>({detected:false,files:[]}),onDeviceNotice:(cb:any)=>{emitted=cb;return()=>{}},
    getTranslationRecovery:async()=>({completed:2,total:5,stale:false,error:'Servizio temporaneamente non disponibile'}),
    getAppLogs:async()=>[], logClientMessage:async()=>{}, getPublishingStatus:async()=>({configured:false,enabled:false,unpublishedCount:0}),
  })
  try {
    await render(<SessionNotes />); await wait()
    await click(document.querySelector('summary'))
    await click(document.querySelector('.session-notes-manage summary'))
    await type(document.querySelector('input')!, 'Appelli')
    await act(async()=>document.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})))
    await type(document.querySelector('textarea')!, 'Ricordare il progetto sintetico.')
    await wait(350)
    check(sessionNotes.groups?.[0].notes==='Ricordare il progetto sintetico.','Session note tab not saved')
    check(memo.notes==='Memo indipendente','Session notes overwrote Memo')
    await ipc.invoke('capture-video-import','dec4-session-notes')
    await render(null); await render(<SessionNotes />); await wait()
    await click(document.querySelector('summary'))
    check(document.querySelector('textarea')?.value==='Ricordare il progetto sintetico.','Saved tab not restored after remount')

    let updated='', translations=0
    api.retryExamNotes=async()=>({success:true,markdown:'# Testo\n\n## Note per l’esame\n\nIndicazione sintetica.'})
    await render(<LectureRecovery lecture={{id:'fixture',markdownFileName:'fixture.md',examNotesStatus:'failed'} as Lecture} disabled={false} translating={false} onTranslate={()=>translations++} onUpdated={value=>{updated=value}} />); await wait()
    check(document.body.textContent?.includes('2/5'),'Recovery progress missing')
    await click(button('Riprendi le parti')); check(translations===1,'Recovery action did not request translation')
    await click(button('Riprova solo note')); check(updated.includes('Indicazione sintetica'),'Exam-only result not forwarded')
    await ipc.invoke('capture-video-import','dec4-recovery')

    await render(<App />); await wait(250)
    const usbRect = document.querySelector('[aria-label="Apri registratore USB"]')!.getBoundingClientRect()
    const tabletRect = document.querySelector('[aria-label="Studio su tablet / libro"]')!.getBoundingClientRect()
    check(usbRect.left < tabletRect.left && usbRect.top < tabletRect.top, 'App: Audio top-left, tablet bottom-right')
    await ipc.invoke('capture-video-import','audit-sidebar-order')
    const control = (label:string)=>document.querySelector<HTMLButtonElement>(`.sidebar [aria-label="${label}"]`)
    await click(control('Apri Memo')); check(document.querySelectorAll('.quick-capture-deck').length === 1,'Memo opens one overlay')
    await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',ctrlKey:true,bubbles:true,cancelable:true}))); await wait()
    check(!document.querySelector('.quick-capture-deck'), 'Ctrl+M toggles the same Memo without creating a second instance')
    await click(control('Apri Sessione'))
    check(!document.querySelector('.quick-capture-backdrop') && document.querySelector('.session-overlay[open]'),'Sessione opens after Memo closes')
    check(!document.querySelector('.session-overlay')?.matches(':modal'),'Sessione must leave sidebar available')
    await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',ctrlKey:true,bubbles:true,cancelable:true}))); await wait()
    check(document.querySelector('.quick-capture-backdrop'),'Ctrl+M must open Memo from Sessione')
    check(!document.querySelector('.session-overlay')?.matches(':modal'),'Sessione must not cover Memo with a native modal')
    const memoInput=document.querySelector<HTMLElement>('.quick-capture-deck textarea')!
    memoInput.focus(); check(document.activeElement===memoInput && !memoInput.closest('[inert]'),'Memo must remain editable over Sessione')
    await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))); await wait()
    check(!document.querySelector('.quick-capture-backdrop') && document.querySelector('.session-overlay[open]'),'Escape must return to Sessione')
    const nativeSession=document.querySelector<HTMLDialogElement>('.session-overlay')!
    nativeSession.close(); nativeSession.showModal()
    await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'m',ctrlKey:true,bubbles:true,cancelable:true}))); await wait()
    const nativeMemo=document.querySelector<HTMLElement>('.quick-capture-deck textarea')!
    check(nativeSession.contains(nativeMemo),'Memo must be in the native top layer when Sessione is modal')
    nativeMemo.focus(); check(document.activeElement===nativeMemo,'Memo must be editable over native Sessione')
    await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))); await wait()
    check(nativeSession.open && !document.querySelector('.quick-capture-backdrop'),'Escape must preserve native Sessione')
    nativeSession.close(); nativeSession.show()
    await render(<><App /><SessionDialog title="Modifica esame" onClose={() => {}}><input aria-label="Nome esame" /></SessionDialog></>); await wait(250)
    const examDialog = document.querySelector<HTMLDialogElement>('dialog:modal')!
    examDialog.querySelector('input')!.focus()
    await act(async()=>document.activeElement!.dispatchEvent(new KeyboardEvent('keydown',{key:'m',ctrlKey:true,bubbles:true,cancelable:true}))); await wait()
    const examMemo = document.querySelector<HTMLTextAreaElement>('.quick-capture-deck textarea')
    check(examMemo && examDialog.contains(examMemo),'Ctrl+M must open editable Memo inside Sessione exam dialog')
    examMemo!.focus(); check(document.activeElement===examMemo,'Memo focus must remain inside native exam dialog')
    await type(examMemo!, 'Memo scritto dalla modifica esame'); await wait(350)
    check(memo.notes==='Memo scritto dalla modifica esame','Memo entered over exam dialog must persist independently')
    await act(async()=>ipc.invoke('nov27-screenshot-escape')); await wait()
    check(examDialog.open && !document.querySelector('.quick-capture-backdrop'),'Escape must close only Memo over exam dialog')
    await render(<App />); await wait(250)
    await click(control('Studio su tablet / libro'))
    const tabletDialog = document.querySelector<HTMLDialogElement>('.external-study-focus:modal')!
    check(tabletDialog,'Tablet native dialog must open')
    await act(async()=>tabletDialog.querySelector('button')!.dispatchEvent(new KeyboardEvent('keydown',{key:'m',ctrlKey:true,bubbles:true,cancelable:true}))); await wait()
    const tabletMemo = document.querySelector<HTMLTextAreaElement>('.quick-capture-deck textarea')
    check(tabletMemo && tabletDialog.contains(tabletMemo),'Ctrl+M must open editable Memo inside tablet dialog')
    tabletMemo!.focus(); check(document.activeElement===tabletMemo,'Memo must accept focus over tablet timer')
    await ipc.invoke('capture-video-import','dec6-dec8-tablet-memo')
    await act(async()=>ipc.invoke('nov27-screenshot-escape')); await wait()
    check(tabletDialog.open && !document.querySelector('.quick-capture-backdrop'),'Escape must preserve tablet timer')
    await click(button('Riduci'))
    const hadSession = Boolean(document.querySelector('.session-overlay[open]'))
    await click(control('Apri Memo')); check(Boolean(document.querySelector('.session-overlay[open]')) === hadSession,'Memo must preserve the underlying Sessione')
    await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))); await wait()
    await click(control('Consulta il corso')); check(!document.querySelector('.memo-page') && document.querySelector('.course-chat-overlay'),'RAG must replace Memo')
    await click(control('Apri registratore USB')); check(!document.querySelector('.course-chat-overlay') && document.querySelector('.usb-modal-overlay'),'Audio must replace RAG')
    await click(control('Fai una pausa')); check(!document.querySelector('.usb-modal-overlay') && document.querySelector('.home-pause-card'),'Pause must replace Audio')
    const memoControl=control('Apri Memo')!
    check(!memoControl.closest('[inert]'),'Pause must leave menu operable')
    await click(memoControl); check(document.querySelector('.home-pause-card') && document.querySelector('.quick-capture-backdrop'),'Memo preserves Pause underneath')
    await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))); await wait()
    const tools=document.querySelector<HTMLElement>('.sidebar-tools summary')!
    await click(tools); await click(control('Apri log di sistema'))
    check(!document.querySelector('.memo-page') && document.querySelector('.log-viewer-modal-content'),'Log must replace Memo')
    await click(tools); await click(control('Apri impostazioni'))
    check(!document.querySelector('.log-viewer-modal-content') && document.querySelector('.settings-modal-overlay'),'Settings must replace Log')
    await click(control('Apri Sessione')); check(!document.querySelector('.settings-modal-overlay'),'Sessione must close Settings')
    const destinations = [
      ['Apri Sessione','.session-overlay[open]'], ['Consulta il corso','.course-chat-overlay'],
      ['Apri registratore USB','.usb-modal-overlay'], ['Fai una pausa','.home-pause-card'],
      ['Apri log di sistema','.log-viewer-modal-content'], ['Apri impostazioni','.settings-modal-overlay']
    ]
    const navigate = async (label:string) => {
      if (label==='Apri log di sistema' || label==='Apri impostazioni') {
        const details=document.querySelector<HTMLDetailsElement>('.sidebar-tools')!
        if (!details.open) await click(details.querySelector('summary'))
      }
      const target=control(label)!, rect=target.getBoundingClientRect()
      check(!target.closest('[inert]'),'Menu inert during '+label)
      check(target.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)), 'Menu covered during '+label)
      await click(target)
    }
    for (const [from] of destinations) for (const [to,selector] of destinations) {
      if (from===to) continue
      await navigate(from); await navigate(to)
      check(document.querySelector(selector),'Destination missing: '+from+' -> '+to)
      check(destinations.filter(([,query])=>document.querySelector(query)).length===1,'Overlapping menu sections: '+from+' -> '+to)
    }
    await navigate('Apri Sessione')
    await click(document.querySelector('.session-notes summary'))
    await ipc.invoke('capture-video-import','dec4-session-expanded')
    await ipc.invoke('capture-video-import','dec4-menu-session')
    await render(null)

    const now=new Date(), old=new Date(now); old.setDate(old.getDate()-14)
    const date=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
    await render(<StudyHistoryOverview history={[{date:date(old),totalSeconds:7200},{date:date(now),totalSeconds:1800}]} />)
    check([...document.querySelectorAll<HTMLElement>('.bar-fill')].some(item=>item.style.height==='25%'),'Chart must use historical record')
    await ipc.invoke('capture-video-import','dec4-history')
    await render(<DeviceNotices />)
    // Hold the middle frame only for visual capture; production remains two seconds.
    const nativeTimeout=window.setTimeout
    style.textContent += '\n.device-notice { animation-duration: 20s; animation-delay: -5s; }'
    window.setTimeout=((handler:TimerHandler, timeout?:number, ...args:any[])=>nativeTimeout(handler,timeout===2000 ? 20000 : timeout,...args)) as typeof window.setTimeout
    try {
      await act(async()=>emitted({kind:'internet-disconnected'}))
      check(document.querySelector('.device-notice')?.textContent?.includes('Internet non disponibile'),'Internet notice not shown')
      await ipc.invoke('capture-video-import','dec4-internet')
    } finally { window.setTimeout=nativeTimeout }
    await runDecember6Scenarios(root, api)
  } finally { await render(null); Object.keys(api).forEach(key=>delete api[key]); Object.assign(api,previous); style.remove() }
}
