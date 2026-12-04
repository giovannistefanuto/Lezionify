import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { InternetConnection } from '../../shared/internetConnection'
import { deviceNoticePreferences } from '../../shared/deviceNotices'
import { AiJobStore, type TranslationCheckpoint } from '../../electron/main/ai/aiJobStore'
import { FileStorageService } from '../../electron/main/fileStorage'
import { prepareTranslation } from '../../electron/main/ai/translationIntegrity'
import { translateDocument } from '../../electron/main/ai/translationDocument'
import { GeminiRequestManager } from '../../electron/main/ai/geminiRequestManager'
import { GeminiService } from '../../electron/main/gemini'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { StudyHistoryOverview } from '../../src/components/StudyHistoryOverview'

describe('scala storica del grafico settimanale', () => {
  it('mantiene il record storico come massimo anche nelle settimane meno intense', () => {
    const now = new Date(), key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
    const old = new Date(now); old.setDate(old.getDate()-14)
    const html = renderToStaticMarkup(createElement(StudyHistoryOverview, {history: [{ date: key(old), totalSeconds: 7200 }, { date: key(now), totalSeconds: 1800 }]}))
    expect(html).toContain('height:25%')
    expect(html).not.toContain('height:50%')
  })
  it('porta al 100% anche un record inferiore a un’ora', () => {
    const now = new Date(), date = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
    expect(renderToStaticMarkup(createElement(StudyHistoryOverview, {history: [{ date, totalSeconds: 600 }]}))).toContain('height:100%')
  })
})

describe('connessione internet stabile', () => {
  it('ignora brevi fluttuazioni e avvisa una sola volta dopo tre minuti consecutivi', () => {
    const connection = new InternetConnection()
    expect(connection.sample(true, 0)).toBe(false)
    for (let at=15000;at<=45000;at+=15000) expect(connection.sample(false,at)).toBe(false)
    expect(connection.sample(true,60000)).toBe(false)
    for (let at=75000;at<255000;at+=15000) expect(connection.sample(false,at)).toBe(false)
    expect(connection.sample(false,255000)).toBe(true)
    expect(connection.sample(false,270000)).toBe(false)
    connection.sample(true,285000)
    for (let at=300000;at<480000;at+=15000) expect(connection.sample(false,at)).toBe(false)
    expect(connection.sample(false,480000)).toBe(true)
  })
  it('non conta la sospensione e gestisce preferenze preesistenti', () => {
    const connection = new InternetConnection()
    connection.sample(false, 0)
    expect(connection.sample(false, 300000)).toBe(false)
    expect(deviceNoticePreferences().internet).toBe(true)
    expect(deviceNoticePreferences({internet:false}).internet).toBe(false)
  })
})

describe('recupero ENG e archivi indipendenti', () => {
  it('conserva su disco le sezioni valide dopo un errore e riprende solo le mancanti', async () => {
    const directory = await mkdtemp(join(tmpdir(),'lezionify-dec4-'))
    try {
      const store = new AiJobStore(directory), manager = new GeminiRequestManager()
      const envelope = prepareTranslation(Array.from({length:5}, (_,i)=>`## ${i+1}. Titolo\n\n${'Testo tecnico con $x$. '.repeat(180)}`).join('\n\n'))
      let failed = false
      const requested: string[][] = []
      const generateContent = vi.fn(async (params: any) => {
        const source = JSON.parse(params.contents.split('SOURCE_DOCUMENT_JSON:\n')[1])
        requested.push(Object.keys(source))
        if (requested.length === 2 && !failed) { failed=true; throw new Error('503 sintetico') }
        return {text:JSON.stringify(source),candidates:[{finishReason:'STOP'}]}
      })
      vi.spyOn(manager.getTransport(),'getClient').mockReturnValue({models:{generateContent}} as never)
      vi.spyOn(manager,'execute').mockImplementation(async options=>options.call('synthetic','gemini-3.5-flash',new AbortController().signal) as never)
      const options = {manager,envelope,keys:[{key:'synthetic',quotaGroup:'test'}],preferred:'gemini-3.5-flash',fallbacks:[],onCheckpoint:(checkpoint:TranslationCheckpoint)=>store.saveTranslationCheckpoint('fixture',checkpoint)}
      await expect(translateDocument(options)).rejects.toThrow('503 sintetico')
      const cached = await new AiJobStore(directory).loadTranslationCheckpoint('fixture')
      expect(Object.keys(cached!.sections).length).toBeGreaterThan(0)
      requested.length=0
      const result = await translateDocument({...options,checkpoint:cached})
      expect(result).toBe(envelope.sections.map(s=>s.trim()).join('\n\n'))
      expect(requested.flat()).not.toContain('s0')
      // Changing the source invalidates every previously translated section.
      requested.length=0
      await translateDocument({...options,envelope:prepareTranslation('# Fonte nuova\n\nTesto diverso.'),checkpoint:cached})
      expect(requested.flat()).toContain('s0')
      await store.deleteForLecture('fixture')
      expect(await store.loadTranslationCheckpoint('fixture')).toBeNull()
    } finally { await rm(directory,{recursive:true,force:true}) }
  })
  it('salva Memo e appunti Sessione in file separati e li rilegge dopo un riavvio', async () => {
    const directory = await mkdtemp(join(tmpdir(),'lezionify-session-notes-'))
    try {
      const storage = new FileStorageService(directory)
      await storage.writeScratchpad({todos:[],notes:'Memo sintetico',updatedAt:new Date().toISOString()})
      await storage.writeScratchpad({todos:[],notes:'Sessione sintetica',groups:[{id:'tab',name:'Appelli',shortcut:'A',notes:'Date sintetiche'}],updatedAt:new Date().toISOString()},true)
      const reopened = new FileStorageService(directory)
      expect((await reopened.readScratchpad()).notes).toBe('Memo sintetico')
      expect((await reopened.readScratchpad(true)).groups?.[0].notes).toBe('Date sintetiche')
      expect((await reopened.readScratchpad(true)).notes).toBe('Sessione sintetica')
    } finally { await rm(directory,{recursive:true,force:true}) }
  })
})

describe('esito delle note esame', () => {
  it.each(['absent','failed'] as const)('espone %s senza perdere la dispensa', async expected => {
    const gemini = new GeminiService()
    vi.spyOn(gemini,'segmentTranscript').mockResolvedValue([])
    vi.spyOn(gemini,'generateOverviewAndTitle').mockResolvedValue({title:'Titolo',overview:'Panoramica'})
    const notes = vi.spyOn(gemini,'extractExamNotes')
    if (expected==='failed') notes.mockRejectedValue(new Error('503 sintetico'))
    else notes.mockResolvedValue(null)
    vi.spyOn(gemini,'generateSectionNotes').mockResolvedValue('## Contenuto\n\nDispensa sintetica.')
    const statuses: string[]=[]
    const markdown = await gemini.generateLectureNotes({apiKey:'synthetic',model:'gemini-3.5-flash',transcript:'parola '.repeat(1300),courseCode:'TEST',recordedAt:null,sourceAudioFileName:'test.mp3',lectureId:'test',onExamNotesStatus:status=>statuses.push(status)})
    expect(markdown).toContain('Dispensa sintetica')
    expect(statuses).toEqual([expected])
  })
})
