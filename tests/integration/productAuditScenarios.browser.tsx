import React, { act } from 'react'
import type { Root } from 'react-dom/client'
import { useSessione } from '../../src/hooks/useSessione'
import { useSettings } from '../../src/hooks/useSettings'
import { SettingsModal } from '../../src/components/SettingsModal'
import { QnaSidebar } from '../../src/components/QnaSidebar'
import { useFocusModeController } from '../../src/hooks/useFocusModeController'
import { SessionCourseEditor } from '../../src/components/sessione/SessionCourseEditor'
import { SessionDialog } from '../../src/components/sessione/SessionDialog'
import { CourseManagementModal } from '../../src/components/CourseManagementModal'
import { AudioImportModal } from '../../src/components/AudioImportModal'
import { LectureDrawer } from '../../src/components/LectureDrawer'
import { captureLanguagePoint } from '../../src/utils/sectionAlignment'
import { SessionCalendar, type CalendarExam } from '../../src/components/sessione/SessionCalendar'

declare const require: any

export async function runProductAuditScenarios(root: Root, api: any) {
  const previous = { ...api }
  const ipc = require('electron').ipcRenderer
  const style = document.createElement('style')
  style.textContent = await ipc.invoke('video-import-styles')
  document.head.append(style)
  const wait = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 70)) })
  const check = (condition: unknown, message: string) => { if (!condition) throw new Error(message) }
  const render = (node: React.ReactNode) => act(async () => root.render(node))
  const click = async (label: string) => {
    const button = [...document.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent?.trim() === label)
    check(button, 'Controllo assente: ' + label)
    await act(async () => button!.click())
  }
  let revision = 7
  const sent: number[] = []
  api.sessione = {
    state: async () => ({ revision }),
    apply: async (command: any) => {
      sent.push(command.baseRevision)
      const saved = command.baseRevision === revision
      if (saved) revision++
      return { status: saved ? 'saved' : 'conflict', archive: { revision } }
    }
  }
  let result = false
  function Harness() {
    const session = useSessione()
    return <button onClick={async () => {
      await session.apply({ type: 'save' } as any)
      result = await session.apply({ type: 'confirm' } as any)
    }}>Salva e conferma audit</button>
  }
  try {
    await act(async () => root.render(<Harness />))
    await act(async () => { document.querySelector<HTMLButtonElement>('button')!.click(); await new Promise(resolve => setTimeout(resolve, 30)) })
    if (!result || sent.join(',') !== '7,8') throw new Error('C01: Salva e conferma usa revisione obsoleta: ' + sent.join(','))
    revision++
    await act(async () => { document.querySelector<HTMLButtonElement>('button')!.click(); await new Promise(resolve => setTimeout(resolve, 30)) })
    check(sent[2] === 9 && sent[3] === 10, 'C01: conflitto esterno deve aggiornare la revisione per il tentativo successivo')
    await render(null)

    let settings: any
    let saved: any
    api.getSettings = async () => ({ apiKeys: [], apiKey: '', activeKeyIndex: 0, autoRotateOnQuota: true, model: 'gemini-3.6-flash', autoProcessOnImport: false })
    api.saveSettings = async (value: any) => { saved = value; return { ...await api.getSettings(), ...value } }
    const notice = () => {}
    function SettingsProbe() { settings = useSettings(notice); return null }
    await render(<SettingsProbe />)
    await act(async () => settings.loadSettings())
    await act(async () => settings.setNewKeyInput('synthetic-pending-key'))
    await act(async () => settings.handleSaveSettings())
    check(saved.apiKeys[0] === 'synthetic-pending-key', 'C08: chiave digitata deve essere inclusa senza premere Aggiungi')
    await render(null)
    let closed = 0
    const props: any = { show: true, onClose: () => { closed++ }, inputApiKeys: [], inputApiKeyQuotaGroups: [], setQuotaGroupForKey: notice, activeKeyIdx: 0, setActiveKeyIdx: notice, autoRotate: true, setAutoRotate: notice, autoProcessOnImport: false, setAutoProcessOnImport: notice, inputModel: 'gemini-3.6-flash', setInputModel: notice, newKeyInput: '', setNewKeyInput: notice, keyTestStates: {}, isSaving: false, onAddKey: notice, onRemoveKey: notice, onTestKey: notice, onSave: notice, publishingEnabled: false, setPublishingEnabled: notice, publishingRepoUrl: '', setPublishingRepoUrl: notice, publishingToken: '', setPublishingToken: notice, publishingStatus: null }
    await render(<SettingsModal {...props} />)
    await render(<SettingsModal {...props} inputModel="gemini-2.5-flash" />)
    await click('Studio')
    check(document.querySelector('.settings-modal-footer')?.textContent?.includes('Modifiche non salvate'), 'C08: stato dirty deve restare visibile tra schede')
    check([...document.querySelectorAll('button')].some(item => item.textContent === 'Salva Impostazioni'), 'C08: salvataggio deve restare disponibile')
    await ipc.invoke('capture-video-import', 'audit-settings-dirty')
    const originalConfirm = window.confirm
    window.confirm = () => false
    try { await click('Chiudi'); check(closed === 0, 'C08: annullare la chiusura deve conservare le modifiche') }
    finally { window.confirm = originalConfirm }
    await render(null)

    let questions = 0
    await render(<QnaSidebar threads={[]} activeThreadId={null} setActiveThreadId={notice} isGenerating={false} error={null} onSendMessage={notice} onDeleteThread={notice} onClose={notice} onNewQuestion={() => questions++} />)
    await click('+ Nuova domanda sulla lezione')
    check(questions === 1, 'C04: Q&A vuoto deve poter iniziare una domanda')
    await ipc.invoke('capture-video-import', 'audit-qna-new-question')
    await render(null)

    let readerClosed = 0
    function ReaderProbe() {
      const contentRef = React.useRef<HTMLDivElement>(null), zoomLabelRef = React.useRef<HTMLSpanElement>(null), zoomLevelRef = React.useRef(1)
      useFocusModeController({ isFullScreen: false, setIsFullScreen: notice, pauseTimerActive: false, showFocusLock: false, onClose: () => readerClosed++, requestExitFocus: callback => callback(), exitFromPause: notice, resumeFromPause: notice, handleContinueFocus: notice, contentRef, zoomLabelRef, zoomLevelRef, hasContent: false })
      return <div ref={contentRef}>Reader</div>
    }
    await render(<ReaderProbe />)
    const popover = document.createElement('div'); popover.dataset.popoverOpen = 'true'; popover.textContent = 'Timer'; document.body.appendChild(popover)
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    check(readerClosed === 0, 'C05: Escape sopra un popover non deve chiudere la lezione')
    popover.remove()
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    check(readerClosed === 1, 'C05: senza overlay Escape deve chiudere il reader')
    await render(null)

    const draft: any = { id: 'audit-course', name: 'Sessione sintetica', start: '2026-12-01', end: '2027-02-28', courses: [], plans: [{ id: 'plan', choices: [], name: 'Principale' }], unavailable: [] }
    let confirmOnEnter = false
    await ipc.invoke('feature-test-window-size', { width: 900, height: 640 })
    await render(<SessionDialog title="Aggiungi esame" onClose={() => {}}><SessionCourseEditor draft={draft} planId="plan" today="2026-12-09" courseOptions={['ARCHIVED', 'NEW']} archivedCodes={new Set(['ARCHIVED'])} settings={{ courses: {} } as any} busy={false} canSaveAndConfirm onSave={async (_, options) => { confirmOnEnter = options?.confirm === true; return true }} /></SessionDialog>)
    check(document.querySelector('select')?.value === 'NEW', 'C02: non preselezionare un corso archiviato')
    await act(async () => {
      const field = document.querySelector<HTMLInputElement>('input[type="date"]')!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, '2027-01-20')
      field.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => document.querySelector('form')!.requestSubmit())
    check(confirmOnEnter, 'C01: submit da tastiera deve confermare, come il pulsante primario')
    await wait()
    check(document.querySelector('.session-editor-footer')!.getBoundingClientRect().bottom < innerHeight, 'C13: footer esame visibile nella finestra minima')
    await ipc.invoke('capture-video-import', 'audit-session-editor-900')
    await render(null)

    const course: any = { code: 'NEW', name: 'Corso sintetico', cfu: 6, lectureHours: 40, totalHours: 140, individualStudyHours: 100, schedule: [] }
    api.getCourses = async () => [course]
    await render(<CourseManagementModal isOpen initialCourseCode="NEW" onClose={notice} lectures={[]} onRefreshLibrary={async () => {}} onNotice={notice} onOpenSessione={notice} />)
    await wait()
    check(document.querySelector<HTMLInputElement>('input[value="NEW"]'), 'C02: deep link deve aprire direttamente il corso')
    check(document.querySelector('.course-edit-form')!.scrollWidth <= document.querySelector('.course-edit-form')!.clientWidth + 1, 'C02: corso senza overflow orizzontale a 900px')
    await ipc.invoke('capture-video-import', 'audit-course-900')
    await render(null)

    let audioConsent: boolean | undefined
    api.confirmAudioImport = async (_token: string, _files: any, consent: boolean) => { audioConsent = consent; return { imported: [], skipped: [] } }
    api.cancelAudioImport = async () => {}
    await render(<AudioImportModal selection={{ token: 'audit', files: [{ id: 'audio', name: 'Audio sintetico.mp3', courseCode: 'NEW', recordedAt: '2026-12-09T10:00' }] }} courses={[course]} onClose={notice} onImported={notice} />)
    await wait()
    check(document.querySelector('.audio-import-footer')!.getBoundingClientRect().bottom < innerHeight, 'C13: footer audio visibile')
    await ipc.invoke('capture-video-import', 'audit-audio-900')
    await click('Conferma e importa')
    check(audioConsent === false, 'C10: default audio deve essere solo locale')
    await render(null)
    await ipc.invoke('feature-test-window-size', { width: 1240, height: 820 })
    const text = (english: boolean) => Array.from({ length: 12 }, (_, i) => `## ${english ? 'Chapter' : 'Capitolo'} ${i + 1}\n\n${(english ? 'Synthetic English text. ' : 'Testo sintetico italiano. ').repeat(english ? (i === 9 ? 220 : 180) : 80)}\n\n`).join('')
    function ReadingProbe() {
      const [language, setLanguage] = React.useState<'it' | 'en'>('it')
      const props: any = { selectedLecture: { id: 'audit-reading', courseCode: 'NEW', studyStatus: 'da-studiare', status: 'transcript-available', markdownFileName: 'it.md', markdownEnFileName: 'en.md', sourceAudioFileName: 'synthetic.mp3' }, allLectures: [], activeTab: 'markdown', activeLanguage: language, markdownText: text(false), markdownEnText: text(true), transcriptText: '', isLoadingContent: false, isGenerating: false, isTranscribing: false, isTranslating: false, existingCourses: [], settingsModel: 'gemini-3.6-flash', studyStatusLabels: Object.fromEntries(['da-studiare', 'in-corso', 'completata'].map(status => [status, { label: status, icon: '', className: '' }])), formatDate: () => '', formatFileSize: () => '' }
      for (const key of ['onClose','setActiveTab','onStudyStatusChange','onGenerateLectureNotes','onPrintNotes','onCopyMarkdown','onCopyTranscript','onAttachTranscript','onTranscribeAudio','onPasteFromClipboard','onSaveMetadata','onDeleteLecture','onOpenSettings','setIsEditingMetadata','setEditCourseCode','setEditRecordedAt','setShowDeleteConfirm']) props[key] = notice
      return <LectureDrawer {...props} onToggleLanguage={setLanguage} />
    }
    await render(<ReadingProbe />); await wait()
    const container = () => document.querySelector<HTMLElement>('.markdown-view-container')!
    const scroller = () => container().scrollHeight <= container().clientHeight + 1 ? document.querySelector<HTMLElement>('.detail-body')! : container()
    const point = () => captureLanguagePoint(container().querySelector('.markdown-body')!, scroller(), 'audit')
    const headings = container().querySelectorAll('h2')
    scroller().scrollTop += headings[9].getBoundingClientRect().top - scroller().getBoundingClientRect().top + .35 * (headings[10].getBoundingClientRect().top - headings[9].getBoundingClientRect().top)
    await act(async () => scroller().dispatchEvent(new Event('scroll')))
    const before = point()
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', ctrlKey: true, bubbles: true, cancelable: true })))
    await wait()
    const after = point()
    check(after.section === before.section && Math.abs(after.progress - before.progress) < .02, 'Ctrl+L reading alignment: ' + JSON.stringify({ before, after }))
    await ipc.invoke('feature-test-window-size', { width: 900, height: 640 })
    await wait()
    const toolbar = document.querySelector<HTMLElement>('.markdown-card .card-actions')!
    check(toolbar.scrollWidth <= toolbar.clientWidth + 1, 'C03: toolbar senza overflow a 900px')
    await ipc.invoke('capture-video-import', 'audit-drawer-900')
    scroller().scrollTop = 0
    await wait()
    check(document.querySelector('.markdown-card .lecture-preview-focus'), 'Focus deve avere un comando primario nell anteprima')
    check(document.querySelector('.lecture-preview-tools summary')?.textContent === 'Strumenti', 'Strumenti secondari raggruppati')
    await ipc.invoke('capture-video-import', 'audit-drawer-toolbar-900')
    await render(null)
    const exams: CalendarExam[] = [
      { id: 'first', date: '2027-01-06', code: 'A', course: 'Primo esame', label: 'Scritto', status: 'chosen' },
      { id: 'second', date: '2027-02-06', code: 'B', course: 'Secondo esame', label: 'Scritto', status: 'chosen' }
    ]
    const blocks = [
      { id: 'trip', start: '2027-01-08', end: '2027-01-10', label: 'Viaggio di tre giorni con nome completo', blocking: false, excludeStudy: true },
      { id: 'overlap', start: '2027-01-09', end: '2027-01-09', label: 'Altro impegno', blocking: true },
      { id: 'bridge', start: '2027-01-30', end: '2027-02-02', label: 'Ponte tra mesi', blocking: true }
    ]
    let clickedDay = ''
    let editedRange = 0
    await ipc.invoke('feature-test-window-size', { width: 1280, height: 820 })
    await render(<SessionDialog title="Sessione" workspace onClose={notice}><SessionCalendar today="2027-01-01" initialMonth="2027-01-01" exams={exams} unavailable={blocks} onExam={notice} onMove={notice} header={<h2>Sessione invernale</h2>} onDayOff={date => { clickedDay = date }} onUnavailable={() => editedRange++} /></SessionDialog>)
    await wait()
    const bars = [...document.querySelectorAll<HTMLButtonElement>('.session-event-bar')]
    const trip = bars.filter(bar => bar.textContent?.includes('Viaggio'))
    check(trip.length === 1 && trip[0].style.gridColumn === '5 / 8', 'Impegno di tre giorni deve avere una sola barra continua')
    check(bars.filter(bar => bar.textContent?.includes('Ponte tra mesi')).length === 2, 'Impegno fra mesi deve proseguire con due segmenti')
    const overlapping = bars.find(bar => bar.textContent?.includes('Altro impegno'))!
    check(overlapping.getBoundingClientRect().top >= trip[0].getBoundingClientRect().bottom - 1, 'Impegni sovrapposti devono avere righe distinte')
    check(document.querySelector('.session-note')?.textContent?.includes('33 giorni utili') && document.querySelector('.session-after-exam')?.textContent === '(27 dopo Primo esame)', 'Giorni utili dopo appello precedente devono escludere esame e giorni liberi')
    await act(async () => trip[0].click())
    check(clickedDay === '2027-01-08', 'La barra deve aprire la gestione del suo intervallo')
    await act(async () => overlapping.click())
    check(editedRange === 1, 'Impegno ordinario deve aprire periodo e indisponibilità')
    await ipc.invoke('capture-video-import', 'audit-calendar-events')
    await ipc.invoke('feature-test-window-size', { width: 900, height: 640 }); await wait()
    check(trip[0].scrollWidth <= trip[0].clientWidth + 1 && getComputedStyle(trip[0]).whiteSpace === 'normal', 'Nome evento deve andare a capo senza tagli')
    await ipc.invoke('capture-video-import', 'audit-calendar-events-900')
  } finally {
    await act(async () => root.render(null))
    Object.keys(api).forEach(key => { delete api[key] })
    Object.assign(api, previous)
    style.remove()
    await ipc.invoke('feature-test-window-size', { width: 1240, height: 820 })
  }
}
