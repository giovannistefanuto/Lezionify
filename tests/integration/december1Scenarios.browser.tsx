import React, { act } from 'react'
import type { Root } from 'react-dom/client'
import { LectureDrawer } from '../../src/components/LectureDrawer'
import { QnaSidebar } from '../../src/components/QnaSidebar'
import { useQna } from '../../src/hooks/useQna'
import type { Lecture, LectureHighlight, QnaThread } from '../../shared/archive'

declare const require: any
const check = (value: unknown, message: string) => {
  if (!value) throw new Error(message)
}

function QnaCancelHarness() {
  const {
    threads,
    activeThreadId,
    setActiveThreadId,
    isGeneratingQna,
    isCancellingQna,
    qnaStatuses,
    qnaError,
    sendMessage,
    cancelMessage,
    deleteThread
  } = useQna('dec1-qna-lec')
  React.useEffect(() => {
    if (threads.length > 0 && !activeThreadId) {
      setActiveThreadId(threads[0].id)
    }
  }, [threads, activeThreadId, setActiveThreadId])
  return (
    <div className="qna-standard-layout" style={{ height: 640 }}>
      <QnaSidebar
        threads={threads}
        activeThreadId={activeThreadId}
        setActiveThreadId={setActiveThreadId}
        isGenerating={isGeneratingQna}
        isCancelling={isCancellingQna}
        qnaStatus={activeThreadId ? (qnaStatuses[activeThreadId] ?? null) : null}
        error={qnaError}
        onSendMessage={sendMessage}
        onCancelMessage={isGeneratingQna ? cancelMessage : undefined}
        onDeleteThread={deleteThread}
        onClose={() => {}}
      />
    </div>
  )
}

export async function runDecember1Scenarios(root: Root, api: any) {
  const previous = { ...api }
  const ipc = require('electron').ipcRenderer
  const render = async (node: React.ReactNode) => act(async () => root.render(node))
  const wait = async (ms = 40) => act(async () => { await new Promise(resolve => setTimeout(resolve, ms)) })
  const until = async (test: () => boolean, message: string) => {
    for (let i = 0; i < 80; i++) {
      if (test()) return
      await wait(25)
    }
    throw new Error(message)
  }

  try {
    // 1. Pre-selected text becomes highlighted immediately when Evidenziatore is activated
    const savedHighlights: Record<string, LectureHighlight[]> = {}
    api.getHighlights = async (id: string) => savedHighlights[id] ?? []
    api.saveHighlights = async (id: string, data: LectureHighlight[]) => {
      savedHighlights[id] = data
    }
    api.loadQnaThreads = async () => []
    api.saveQnaThreads = async () => {}
    api.getLectureStudyTime = async () => ({ totalSeconds: 0 })

    const lecture: Lecture = {
      id: 'dec1-hl-lec',
      courseCode: 'ML',
      recordedAt: '2026-12-01T10:00:00',
      sourceAudioFileName: 'ML 2026-1201-10-00-00.wav',
      sourceTranscriptFileName: null,
      audioFileName: 'dec1-hl-lec.wav',
      transcriptFileName: null,
      markdownFileName: 'dec1-hl-lec.md',
      markdownEnFileName: null,
      byteSize: 1024,
      checksum: 'dec1-hl-checksum',
      importedAt: '2026-12-01T10:00:00.000Z',
      status: 'markdown-ready',
      studyStatus: 'da-studiare',
      title: 'Policy Gradient'
    }
    const markdown = '## REINFORCE\n\nIl metodo REINFORCE aggiorna i parametri della policy lungo il gradiente stimato.'

    await render(
      <LectureDrawer
        selectedLecture={lecture}
        allLectures={[lecture]}
        onClose={() => {}}
        activeTab="markdown"
        setActiveTab={() => {}}
        markdownText={markdown}
        transcriptText={null}
        studySet={null}
        isGeneratingStudySet={false}
        studySetError={null}
        onGenerateStudySet={() => {}}
        isLoadingContent={false}
        isGenerating={false}
        generationProgress={null}
        generationError={null}
        isTranscribing={false}
        transcribeError={null}
        copyFeedback={null}
        isEditingMetadata={false}
        setIsEditingMetadata={() => {}}
        editCourseCode="ML"
        setEditCourseCode={() => {}}
        editRecordedAt="2026-12-01T10:00"
        setEditRecordedAt={() => {}}
        showDeleteConfirm={false}
        setShowDeleteConfirm={() => {}}
        existingCourses={['ML']}
        settingsModel="gemini-3.5-flash"
        onStudyStatusChange={async () => true}
        onGenerateLectureNotes={() => {}}
        onPrintNotes={() => {}}
        onCopyMarkdown={() => {}}
        onCopyTranscript={() => {}}
        onAttachTranscript={() => {}}
        onTranscribeAudio={() => {}}
        onPasteFromClipboard={() => {}}
        onSaveMetadata={() => {}}
        onDeleteLecture={() => {}}
        onOpenSettings={() => {}}
        formatDate={(d) => d ?? ''}
        formatFileSize={(bytes) => `${bytes} B`}
        studyStatusLabels={{
          'da-studiare': { label: 'Da studiare', icon: '○', className: 'to-study' },
          'in-corso': { label: 'In corso', icon: '◐', className: 'in-progress' },
          completata: { label: 'Completata', icon: '✓', className: 'completed' }
        }}
      />
    )
    await until(() => Boolean(document.querySelector('.markdown-body p')), 'Markdown paragraph did not mount')
    await wait(60)

    const paragraph = document.querySelector('.markdown-body p')!
    const textNode = paragraph.firstChild!
    const range = document.createRange()
    range.setStart(textNode, 3)
    range.setEnd(textNode, 19)
    const selection = window.getSelection()!
    selection.removeAllRanges()
    selection.addRange(range)
    check(selection.toString() === 'metodo REINFORCE', 'Initial text selection failed')

    const highlighterButton = document.querySelector<HTMLButtonElement>('[aria-label="Evidenziatore"]')!
    check(Boolean(highlighterButton), 'Evidenziatore button not found')
    await act(async () => {
      const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      highlighterButton.dispatchEvent(down)
      check(down.defaultPrevented, 'Evidenziatore mousedown must preventDefault to keep selection')
      highlighterButton.click()
    })
    await until(() => (savedHighlights['dec1-hl-lec']?.length ?? 0) === 1, 'Pre-selected text was not highlighted on activation')
    check(savedHighlights['dec1-hl-lec'][0].text === 'metodo REINFORCE', 'Saved highlight text mismatch')
    check(savedHighlights['dec1-hl-lec'][0].style === 'highlight', 'Saved highlight style should be highlight')
    check(highlighterButton.classList.contains('active'), 'Highlighter mode should stay active after highlighting pre-selected text')
    check(window.getSelection()?.isCollapsed !== false, 'Selection should be cleared after highlighting')

    // 2. Q&A Cancel button aborts pending request, removes unsent question, restores draft without error
    let persistedThreads: QnaThread[] = [{
      id: 'thread-cancel',
      quote: 'Il metodo REINFORCE aggiorna i parametri',
      anchorString: 'Il metodo REINFORCE',
      contextHeading: 'REINFORCE',
      messages: [],
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z'
    }]
    let resolvePendingQna: ((value: { success: boolean; error?: string }) => void) | null = null
    let cancelCalls = 0

    api.loadQnaThreads = async () => persistedThreads
    api.saveQnaThreads = async (_lectureId: string, next: QnaThread[]) => {
      persistedThreads = next
    }
    api.prepareQnaRequest = async () => ({
      systemInstruction: 'test',
      question: 'Domanda con refuso',
      useFullContext: true,
      includeOtherQna: false,
      responseLength: 'brief',
      searchOnline: false,
      thinkDeeper: false,
      attachmentIds: []
    })
    api.generateQnaResponse = () => new Promise((resolve) => {
      resolvePendingQna = resolve
    })
    api.cancelQnaResponses = async () => {
      cancelCalls++
      resolvePendingQna?.({ success: false, error: 'Richiesta annullata.' })
    }
    api.onQnaStatus = () => () => {}
    api.onQnaChunk = () => () => {}

    await render(<QnaCancelHarness />)
    await until(() => Boolean(document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Domanda sulla lezione"]')), 'Q&A textarea did not mount')

    const textarea = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Domanda sulla lezione"]')!
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
    await act(async () => {
      setter.call(textarea, 'Domanda con refuso')
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const sendButton = document.querySelector<HTMLButtonElement>('.qna-send-btn')!
    await act(async () => sendButton.click())
    await until(() => Boolean(document.querySelector<HTMLButtonElement>('[aria-label="Annulla domanda"]')), 'Annulla button did not appear while generating Q&A')

    const cancelButton = document.querySelector<HTMLButtonElement>('[aria-label="Annulla domanda"]')!
    await act(async () => cancelButton.click())
    await until(() => !document.querySelector('[aria-label="Annulla domanda"]'), 'Annulla button did not disappear after cancellation')

    check(cancelCalls === 1, 'cancelQnaResponses was not called')
    check(persistedThreads[0].messages.length === 0, 'Cancelled question must be removed from persisted thread')
    check(!document.querySelector('.qna-error'), 'User-initiated cancellation must not show an error banner')
    check(
      document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Domanda sulla lezione"]')?.value === 'Domanda con refuso',
      'Cancelled question draft was not restored in the textarea'
    )

    ipc.send('test-checkpoint', 'December 1: highlighter on pre-selected text and Q&A cancel passed')
  } finally {
    await render(null)
    for (const key of Object.keys(api)) {
      if (!(key in previous)) delete api[key]
    }
    Object.assign(api, previous)
  }
}
