import React, { act } from 'react'
import type { Root } from 'react-dom/client'
import { useLectures } from '../../src/hooks/useLectures'
import { useQna } from '../../src/hooks/useQna'
import { ArchiveSearch } from '../../src/components/ArchiveSearch'
import { LectureList } from '../../src/components/LectureList'
import { PdfExportButton } from '../../src/components/PdfExportButton'
import { YoutubeLocalPlayer } from '../../src/components/YoutubeLocalPlayer'
import {
  youtubeAudioElement,
  pauseYoutubeAudio
} from '../../src/utils/youtubePlayback'
import { MermaidDiagram, mermaidPng } from '../../src/components/MermaidDiagram'
import { QnaSidebar } from '../../src/components/QnaSidebar'
import { buildQnaPrompt } from '../../shared/qnaPrompt'

declare const require: any
const check = (value: unknown, message: string) => {
  if (!value) throw new Error(message)
}
export async function runNovember30Scenarios(root: Root, api: any) {
  const previous = { ...api }
  const ipc = require('electron').ipcRenderer
  const previousWindow = await ipc.invoke('nov27-window-state')
  const style = document.createElement('style')
  style.textContent = await ipc.invoke('video-import-styles')
  document.head.append(style)
  const render = async (node: React.ReactNode) =>
    act(async () => root.render(node))
  const wait = async (ms = 50) =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms))
    })
  const until = async (test: () => boolean, message: string) => {
    for (let i = 0; i < 120; i++) {
      if (test()) return
      await wait()
    }
    throw new Error(message + ': ' + document.body.textContent?.slice(-1000))
  }
  let current: any
  const savedClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  try {
    // Native media events, with no replacement of HTMLMediaElement.play/pause.
    window.dispatchEvent(
      new CustomEvent('lezionify:lecture-playback', {
        detail: { playing: false }
      })
    )
    await render(<YoutubeLocalPlayer />)
    const audio = youtubeAudioElement()
    const bytes = new Uint8Array(44 + 16000),
      view = new DataView(bytes.buffer)
    const word = (offset: number, text: string) =>
      [...text].forEach(
        (letter, index) => (bytes[offset + index] = letter.charCodeAt(0))
      )
    word(0, 'RIFF')
    view.setUint32(4, bytes.length - 8, true)
    word(8, 'WAVE')
    word(12, 'fmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, 8000, true)
    view.setUint32(28, 16000, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    word(36, 'data')
    view.setUint32(40, 16000, true)
    audio.src = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
    const source = audio.src
    await act(async () => audio.play())
    await wait(100)
    await render(null)
    await wait(100)
    check(
      audio.isConnected && !audio.paused,
      'Closing music paused native Chromium playback'
    )
    const time = audio.currentTime
    await wait(150)
    check(
      audio.currentTime > time,
      'Native audio stopped advancing outside music: ' + JSON.stringify({ before: time, after: audio.currentTime, duration: audio.duration, paused: audio.paused, ended: audio.ended, loop: audio.loop, readyState: audio.readyState })
    )
    await render(<YoutubeLocalPlayer />)
    await wait(100)
    check(!audio.paused, 'Reopening music paused native playback')
    pauseYoutubeAudio()
    URL.revokeObjectURL(source)
    audio.removeAttribute('src')
    audio.load()
    await render(null)

    const fixture = [
      {
        id: 'intro',
        title: 'Introduzione',
        courseCode: 'IR',
        sourceAudioFileName: 'synthetic.mp3',
        importedAt: '2026-11-01',
        recordedAt: '2026-11-01',
        markdownFileName: 'intro.md',
        studyStatus: 'da-studiare'
      },
      {
        id: 'lab',
        title: 'Laboratorio',
        courseCode: 'IR',
        sourceAudioFileName: 'lab.mp3',
        importedAt: '2026-11-02',
        recordedAt: '2026-11-02',
        markdownFileName: 'lab.md',
        isLaboratory: true
      },
      {
        id: 'other',
        title: 'Altra materia',
        courseCode: 'AI',
        sourceAudioFileName: 'other.mp3',
        importedAt: '2026-11-03',
        recordedAt: '2026-11-03',
        markdownFileName: 'other.md'
      }
    ]
    let resolveScan!: (list: unknown) => void,
      resolveStats!: (list: unknown) => void,
      scans = 0
    const scan = new Promise((resolve) => {
      resolveScan = resolve
    })
    const stats = new Promise((resolve) => {
      resolveStats = resolve
    })
    api.listLectures = async () => fixture
    api.getArchivedCourseCodes = async () => []
    api.getCourseStats = () => stats
    api.scanAndSyncLibrary = () => {
      scans++
      return scan
    }
    function ArchiveHarness() {
      current = useLectures()
      return <p>{current.isLoading ? 'Loading' : current.lectures.length}</p>
    }
    await render(
      <React.StrictMode>
        <ArchiveHarness />
      </React.StrictMode>
    )
    await wait()
    check(
      !current.isLoading && current.lectures.length === 3 && scans === 1,
      'Saved archive is blocked by scan/stats or scan duplicated'
    )
    await act(async () => {
      resolveScan(fixture)
      resolveStats([])
    })
    await wait()
    await render(null)

    const exports: any[] = []
    api.getSettings = async () => ({
      courses: {
        IR: { name: 'Information Retrieval' },
        AI: { name: 'Artificial Intelligence' }
      }
    })
    api.exportNotesPdf = async (request: unknown) => {
      exports.push(request)
      return { canceled: true, missingCount: 0 }
    }
    const clickText = async (text: string) =>
      act(async () => {
        const button = [
          ...document.querySelectorAll<HTMLButtonElement>('button')
        ]
          .filter((button) => button.textContent === text)
          .at(-1)
        check(button && !button.disabled, 'Missing enabled button: ' + text)
        button!.click()
      })
    await render(
      <PdfExportButton
        request={{ kind: 'lecture', lectureId: 'intro', language: 'en' }}
      />
    )
    await clickText('Esporta')
    await wait()
    check(
      exports.at(-1).lectureId === 'intro' &&
        exports.at(-1).language === 'en' &&
        !document.querySelector('[role="dialog"]'),
      'Lesson export opened general flow'
    )
    await render(null)
    await render(
      <PdfExportButton
        request={{ kind: 'course', courseCode: 'IR', language: 'it' }}
      />
    )
    await clickText('Esporta')
    await wait()
    check(
      document.querySelectorAll('.pdf-export-row').length === 2,
      'Initial course filter lost'
    )
    const select = document.querySelectorAll<HTMLSelectElement>(
      '.pdf-export-filters select'
    )[1]
    await act(async () => {
      select.value = 'lab'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    await clickText('Seleziona tutto')
    await clickText('Esporta')
    await wait()
    check(
      exports.at(-1).lectureId === 'lab',
      'Laboratory filter exported hidden lessons'
    )
    for (const theme of ['light', 'dark']) {
      document.documentElement.setAttribute('data-theme', theme)
      await ipc.invoke('capture-video-import', 'nov27-export-' + theme)
    }
    await render(null)

    const noop = () => {}
    // The Windows app and body both enforce a 900 px minimum.
    for (const width of [1440, 1100, 900]) {
      await ipc.invoke('feature-test-window-size', { width, height: 900 })
      await render(
        <LectureList
          search={
            <ArchiveSearch
              query=""
              onChange={noop}
              order="relevance"
              onOrderChange={noop}
              inputRef={React.createRef()}
            />
          }
          selectedCourse="tutti"
          isImporting={false}
          pipelineStatus={null}
          onStartPipeline={noop}
          onResumePipeline={noop}
          onStopPipeline={noop}
          onManualSync={noop}
          onImportFiles={noop}
          onImportFolder={noop}
          notice={null}
          onDismissNotice={noop}
          visibleLectures={fixture as any}
          selectedLectureId={null}
          onSelectLecture={noop}
          isLoading={false}
          selectedStudyStatus="tutti"
          formatDate={(date) => date ?? ''}
          hasAnyLectures
          hasConfiguredKey
          onOpenSettings={noop}
        />
      )
      await wait()
      const header = document
        .querySelector('.content-header-clean')!
        .getBoundingClientRect()
      const search = document
        .querySelector('.archive-search')!
        .getBoundingClientRect()
      const input = document
        .querySelector('.archive-search input')!
        .getBoundingClientRect()
      check(
        search.top >= header.bottom - 1 &&
          input.right <= window.innerWidth + 1 &&
          input.left >= 0,
        `Search is detached from list or overflows: ${JSON.stringify({ width, viewport: window.innerWidth, header: header.toJSON(), search: search.toJSON(), input: input.toJSON() })}`
      )
      await ipc.invoke('capture-video-import', `nov27-search-${width}`)
    }
    await ipc.invoke('feature-test-window-size', previousWindow.size)
    await render(null)

    // Original formula sample: actual Mermaid, actual KaTeX/MathML.
    const diagram = String.raw`flowchart TD
Init["Inizializza parametri politica $\theta$"] --> EpisodeGen["Genera episodio $\pi_\theta$: <br>$S_0, A_0, R_1, \dots, R_T$"]
EpisodeGen --> StepLoop["Per ogni step $t = 0, 1, \dots, T-1$:"]
StepLoop --> ComputeReturn["Calcola $G_t = \sum_{k=t+1}^{T} \gamma^{k-t-1} R_k$"]
ComputeReturn --> UpdateTheta["Aggiorna $\theta \leftarrow \theta + \alpha \gamma^t G_t \nabla_\theta \log \pi(A_t|S_t; \theta)$"]
UpdateTheta --> NextStep{"Fine Episodio?"}
NextStep -- No --> StepLoop
NextStep -- Sì --> EpisodeGen
style EpisodeGen fill:#fff3e0,stroke:#f57c00,stroke-width:2px
style ComputeReturn fill:#e8f5e9,stroke:#388e3c,stroke-width:2px
style UpdateTheta fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
style Init fill:#e1f5fe,stroke:#0288d1,stroke-width:2px`
    await render(<MermaidDiagram source={diagram} />)
    await until(
      () => Boolean(document.querySelector('[data-render-state="ready"]')),
      'Formula diagram did not render'
    )
    check(
      document.querySelectorAll('.mermaid-diagram math').length >= 5,
      'Diagram formulas remain plain text'
    )
    await ipc.invoke('capture-video-import', 'nov27-mermaid-math')
    check(
      (await mermaidPng(diagram)).byteLength > 1000,
      'Math diagram PNG export failed'
    )
    await render(null)

    let stored: any[] = []
    const generation: any[] = []
    api.loadQnaThreads = async () => stored
    api.saveQnaThreads = async (_id: string, threads: any[]) => {
      stored = structuredClone(threads)
    }
    api.prepareQnaRequest = async (_id: string, thread: any, options: any) => ({
      ...buildQnaPrompt({
        thread,
        ...options,
        fullLectureText: 'Contesto originale'
      }),
      ...options,
      attachmentIds: []
    })
    api.generateQnaResponse = async (...args: any[]) => {
      generation.push(structuredClone(args))
      return generation.length === 1
        ? { success: false, error: 'Synthetic provider failure' }
        : {
            success: true,
            text: 'Nuova risposta Think',
            model: 'gemini-3.5-flash-lite',
            thinking: 'HIGH'
          }
    }
    function QnaHarness() {
      current = useQna('intro')
      return null
    }
    await render(<QnaHarness />)
    await wait()
    let threadId = ''
    await act(async () => {
      threadId = await current.createThread('Citazione', '', null)
    })
    await wait()
    await act(async () => {
      await current.sendMessage(threadId, 'Domanda originale', true)
    })
    await wait()
    check(
      stored[0].messages[0].request.systemInstruction.includes(
        'Contesto originale'
      ),
      'Failed generation lost original prompt'
    )
    await act(async () => {
      await current.regenerateMessage(threadId, 0)
    })
    await wait()
    check(
      generation[1][6] === true &&
        generation[1][1].messages[0].request.systemInstruction ===
          stored[0].messages[0].request.systemInstruction,
      'Think retry changed original prompt'
    )
    const before = stored[0].messages.length
    await act(async () => {
      await current.regenerateMessage(threadId, 1)
    })
    await wait()
    check(
      stored[0].messages.length > before &&
        stored[0].messages.some(
          (message: any) => message.text === 'Nuova risposta Think'
        ),
      'Regeneration removed prior response'
    )
    const thread = structuredClone(stored[0])
    await render(null)
    const copied: string[] = []
    const images: ClipboardItem[][] = []
    const originalQuestion = thread.messages[0]
    originalQuestion.request.attachmentIds = ['slide-one', 'slide-two']
    originalQuestion.request.attachmentPages = [3, 7]
    thread.messages = [
      originalQuestion,
      {
        role: 'ai',
        text: 'Risposta standard',
        thinking: 'predefinito',
        timestamp: ''
      }
    ]
    let regenerated = 0
    api.readQnaImage = async (id: string) => ({
      image: { page: id === 'slide-one' ? 3 : 7, day: '2026-11-30' },
      data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8f8AAAAASUVORK5CYII='
    })
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          copied.push(text)
        },
        write: async (items: ClipboardItem[]) => {
          images.push(items)
        }
      }
    })
    await render(
      <div className="qna-standard-layout" style={{ height: 740 }}>
        <QnaSidebar
          threads={[thread]}
          activeThreadId={threadId}
          setActiveThreadId={() => {}}
          isGenerating={false}
          error={null}
          onSendMessage={() => {}}
          onRegenerateMessage={() => {
            regenerated++
          }}
          onDeleteThread={() => {}}
          onClose={() => {}}
        />
      </div>
    )
    await clickText('Copia richiesta')
    await wait()
    check(
      copied[0].includes(thread.messages[0].request.systemInstruction) &&
        copied[0].includes('Domanda originale'),
      'Clipboard omitted system prompt or question'
    )
    check(
      copied[0].includes('pagina 3') && copied[0].includes('pagina 7'),
      'Copied request lost slide page references'
    )
    await clickText('Copia slide 1')
    await clickText('Copia slide 2')
    await wait()
    check(
      images.length === 2 &&
        images.every((items) => items[0].types.includes('image/png')),
      'Each slide needs an independent image clipboard action'
    )
    await clickText('Rigenera con Think')
    check(regenerated === 1, 'Think footer action not connected')
    await ipc.invoke('capture-video-import', 'nov27-qna-actions')
    ipc.send(
      'test-checkpoint',
      'November 30: native music, startup, PDF filters, math and Q&A snapshots passed'
    )
  } finally {
    pauseYoutubeAudio()
    await render(null)
    for (const key of Object.keys(api)) {
      if (!(key in previous)) delete api[key]
    }
    Object.assign(api, previous)
    await ipc.invoke('feature-test-window-size', previousWindow.size)
    style.remove()
    document.documentElement.removeAttribute('data-theme')
    if (savedClipboard)
      Object.defineProperty(navigator, 'clipboard', savedClipboard)
    else delete (navigator as any).clipboard
  }
}
