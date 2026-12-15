import React, { act, useRef } from 'react'
import { useStudyEstimate } from '../../src/hooks/useStudyEstimate'
import { STUDY_TICK_EVENT } from '../../src/utils/studyActivity'
import type { Root } from 'react-dom/client'
import { useQuickCapture } from '../../src/hooks/useQuickCapture'
import { QuickCaptureOverlay } from '../../src/components/QuickCaptureOverlay'
import { FocusLockModal } from '../../src/components/FocusLockModal'
import { COPY_GUARD_KEY } from '../../src/utils/copyGuard'
import { validateScratchpad } from '../../electron/main/archiveValidation'

declare const require: any
export async function runMemoImagesScenarios(root: Root, api: any) {
  const ipc = require('electron').ipcRenderer,
    previous = { ...api }
  const check = (v: unknown, message: string) => {
    if (!v) throw new Error(message)
  }
  const render = (node: React.ReactNode) => act(async () => root.render(node))
  const wait = () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120))
    })
  const style = document.createElement('style')
  style.textContent = await ipc.invoke('video-import-styles')
  document.head.append(style)
  const originalFocus = document.hasFocus
  const oldSamples = localStorage.getItem('lezionify.paragraph-samples.v1')
  const oldPreference = localStorage.getItem('lezionify.study-estimate.enabled')
  const oldHours = localStorage.getItem(COPY_GUARD_KEY)
  const hour = String((new Date().getHours() + 2) % 24).padStart(2, '0')
  localStorage.setItem(
    COPY_GUARD_KEY,
    JSON.stringify({ start: hour + ':00', end: hour + ':01' })
  )
  let capture: ReturnType<typeof useQuickCapture>
  let copyResult: any
  api.getScratchpad = () => ipc.invoke('memo-image-test', 'load')
  api.saveScratchpad = (data: any) => {
    validateScratchpad(data)
    return ipc.invoke('memo-image-test', 'save', data)
  }
  api.putMemoImage = (data: string) =>
    ipc.invoke('memo-image-test', 'put', data)
  api.readMemoImage = (id: string) => ipc.invoke('memo-image-test', 'read', id)
  api.copyMemo = async (groupId?: string, mode = 'all') => {
    copyResult = await ipc.invoke(
      'memo-image-test',
      'probe-copy',
      await api.getScratchpad(),
      groupId,
      mode
    )
    return (await api.getScratchpad()).images?.length ?? 0
  }
  function Harness() {
    capture = useQuickCapture()
    return (
      <>
        <QuickCaptureOverlay page capture={capture} />
        <textarea
          data-native-paste
          aria-label="Destinazione incolla di prova"
          onPaste={(event) => {
            ;(window as any).__memoNativePaste = {
              text: event.clipboardData.getData('text/plain'),
              files: [...event.clipboardData.files].map((file) => ({
                name: file.name,
                size: file.size,
                type: file.type
              }))
            }
            event.preventDefault()
          }}
        />
      </>
    )
  }
  let paused = false,
    language = 'it',
    estimate: ReturnType<typeof useStudyEstimate>
  function EstimateHarness() {
    const ref = useRef<HTMLDivElement>(null)
    estimate = useStudyEstimate({
      lectureId: 'memo-lock-remaining',
      markdown: 'source',
      language,
      enabled: true,
      paused,
      rootRef: ref,
      managedActivity: true
    })
    return (
      <div ref={ref} style={{ height: 200, overflow: 'auto' }}>
        <div className="markdown-body">
          {[1, 2, 3, 4].map((i) => (
            <p key={i} style={{ height: 200 }}>
              Paragrafo {i}.{' '}
              {'Parole di studio per un esempio sintetico. '.repeat(15)}
            </p>
          ))}
        </div>
      </div>
    )
  }
  const paste = async (field: Element, count = 1) => {
    const canvas = document.createElement('canvas')
    canvas.width = 60
    canvas.height = 40
    const context = canvas.getContext('2d')!
    context.fillStyle = '#22aa66'
    context.fillRect(0, 0, 60, 40)
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((blob) => resolve(blob!), 'image/png')
    )
    const data = new DataTransfer()
    for (let i = 0; i < count; i++)
      data.items.add(new File([blob], `prova-${i}.png`, { type: 'image/png' }))
    await act(async () => {
      field.dispatchEvent(
        new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: data
        })
      )
      await new Promise((resolve) => setTimeout(resolve, 200))
    })
    await wait()
  }
  const button = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent?.trim() === text
    )
  const click = async (button: HTMLElement | null | undefined) => {
    check(button, 'Controllo assente')
    await act(async () => button!.click())
    await wait()
  }
  try {
    await render(<Harness />)
    await wait()
    await paste(document.querySelector('.postit-input')!, 2)
    check(
      capture!.images.length === 2,
      'Ctrl+V deve salvare entrambe le immagini'
    )
    check(
      capture!.todos[0].text.includes('[IMMAGINE 1]') &&
        capture!.todos[0].text.includes('[IMMAGINE 2]'),
      'Segnaposto numerati nel testo'
    )
    check(
      document.querySelectorAll('.memo-image-gallery img').length === 2,
      'Miniature visibili'
    )
    const gallery = document.querySelector<HTMLElement>('.memo-image-gallery')!
    check(!gallery.closest('.postit-todo'), 'Le immagini non devono occupare la lista')
    const thumb = gallery.querySelector('figure')!.getBoundingClientRect()
    check(thumb.width <= 75 && thumb.width * 5 + 20 <= gallery.clientWidth + 1, 'Spazio per cinque miniature')
    await ipc.invoke('capture-video-import', 'audit-memo-images')
    await render(null)
    await render(<Harness />)
    await wait()
    for (
      let i = 0;
      i < 15 &&
      document.querySelectorAll('.memo-image-gallery img').length !== 2;
      i++
    )
      await wait()
    check(
      capture!.images.length === 2 &&
        document.querySelectorAll('.memo-image-gallery img').length === 2,
      'Immagini e testo devono sopravvivere al riavvio del componente: ' +
        JSON.stringify({
          images: capture!.images.length,
          thumbs: document.querySelectorAll('.memo-image-gallery img').length,
          error: capture!.error,
          saved: await api.getScratchpad()
        })
    )
    await click(button('Copia tutto'))
    for (let i = 0; i < 20 && !copyResult; i++) await wait()
    check(
      copyResult,
      'Copia nativa non completata: ' + document.body.textContent?.slice(-500)
    )
    check(
      copyResult.text.includes('[IMMAGINE 1]') &&
        copyResult.text.includes('[IMMAGINE 2]'),
      'La clipboard nativa deve contenere il testo con riferimenti'
    )
    check(
      copyResult.files.includes('IMMAGINE-1.png') &&
        copyResult.files.includes('IMMAGINE-2.png'),
      'La clipboard nativa deve contenere entrambi i file numerati'
    )
    check(
      copyResult.paste?.files.length === 3 && copyResult.paste.files.some((file: {name: string}) => file.name === 'Memo.txt'),
      'Un incolla Chromium reale deve ricevere Memo.txt ed entrambe le immagini'
    )
    copyResult = null
    await click(button('Copia solo testo'))
    for (let i = 0; i < 20 && !copyResult; i++) await wait()
    check(
      copyResult.paste?.text.includes('[IMMAGINE 1]') &&
        !copyResult.paste.files.length,
      'Copia solo testo deve consentire un incolla separato'
    )
    await act(async () => capture!.saveGroup(null, 'Immagini di prova', 'I'))
    await wait()
    await paste(document.querySelector('.postit-textarea')!)
    check(
      capture!.images[2].number === 3 &&
        capture!.data.groups?.[0].notes.includes('[IMMAGINE 3]'),
      'Numerazione stabile anche nelle note di un altro gruppo'
    )
    copyResult = null
    await click(button('Copia gruppo'))
    for (let i = 0; i < 20 && !copyResult; i++) await wait()
    check(
      copyResult.files.includes('IMMAGINE-3.png') &&
        !copyResult.files.includes('IMMAGINE-1.png'),
      'Copia gruppo non deve esportare immagini di altri gruppi'
    )
    await act(async () => capture!.deleteGroup(capture!.selectedGroupId))
    await wait()
    validateScratchpad(capture!.data)
    check(
      capture!.images[2].groupId === undefined,
      'Eliminare il gruppo deve conservare le immagini in Senza tag'
    )
    await act(async () => capture!.removeImage(capture!.images[0].id))
    await wait()
    check(
      capture!.images.length === 2 &&
        !capture!.todos[0].text.includes('[IMMAGINE 1]'),
      'Rimuovere l’allegato rimuove il suo segnaposto senza rinumerare gli altri'
    )
    await paste(document.querySelector('.postit-input')!)
    check(
      capture!.images.at(-1)?.number === 4,
      'Un numero rimosso non deve essere riutilizzato'
    )
    let rejected = false
    try {
      await api.putMemoImage('data:image/svg+xml;base64,PHN2Zz4=')
    } catch {
      rejected = true
    }
    check(rejected, 'Il backend deve rifiutare SVG e formati non consentiti')
    await render(
      <FocusLockModal
        show
        courseCode="TEST"
        sessionSeconds={1500}
        lectureTotalSeconds={1560}
        remainingSeconds={18 * 60}
        onContinue={() => {}}
        onQuit={() => {}}
      />
    )
    check(
      document
        .querySelector('.focus-lock-remaining')
        ?.textContent?.includes('18 min'),
      'Focus Lock deve mostrare il tempo restante'
    )
    await wait()
    await ipc.invoke('capture-video-import', 'audit-focus-lock-remaining')
    await render(
      <FocusLockModal
        show
        courseCode="TEST"
        sessionSeconds={1500}
        lectureTotalSeconds={1560}
        remainingSeconds={null}
        onContinue={() => {}}
        onQuit={() => {}}
      />
    )
    check(
      document
        .querySelector('.focus-lock-remaining')
        ?.textContent?.includes('calibrazione'),
      'Nessun minuto inventato senza stima'
    )
    await render(null)
    localStorage.setItem('lezionify.study-estimate.enabled', 'true')
    localStorage.setItem(
      'lezionify.paragraph-samples.v1',
      JSON.stringify(
        [1, 2].map((i) => ({
          document: 'other-' + i,
          day: '2026-12-14',
          words: 100,
          numbers: 0,
          formulas: 0,
          seconds: 60
        }))
      )
    )
    document.hasFocus = () => true
    await render(<EstimateHarness />)
    await act(async () =>
      document.dispatchEvent(
        new CustomEvent(STUDY_TICK_EVENT, {
          detail: { lectureId: 'memo-lock-remaining', seconds: 1 }
        })
      )
    )
    check(
      estimate!.remaining && estimate!.remaining.seconds > 0,
      'La stima residua deve provenire dal modello esistente'
    )
    const remaining = estimate!.remaining!.seconds
    paused = true
    await render(<EstimateHarness />)
    await act(async () =>
      document.dispatchEvent(
        new CustomEvent(STUDY_TICK_EVENT, {
          detail: { lectureId: 'memo-lock-remaining', seconds: 1 }
        })
      )
    )
    check(
      estimate!.remaining?.seconds === remaining && estimate!.label === null,
      'Focus Lock conserva la stima senza avanzare il timer in pausa'
    )
    language = 'en'
    await render(<EstimateHarness />)
    check(
      estimate!.remaining === null,
      'Cambio lingua invalida il valore precedente'
    )
  } finally {
    await render(null)
    for (const key of Object.keys(api)) if (!(key in previous)) delete api[key]
    Object.assign(api, previous)
    style.remove()
    document.hasFocus = originalFocus
    if (oldSamples === null)
      localStorage.removeItem('lezionify.paragraph-samples.v1')
    else localStorage.setItem('lezionify.paragraph-samples.v1', oldSamples)
    if (oldPreference === null)
      localStorage.removeItem('lezionify.study-estimate.enabled')
    else localStorage.setItem('lezionify.study-estimate.enabled', oldPreference)
    localStorage.removeItem('lezionify.study-estimate.v1:memo-lock-remaining')
    if (oldHours === null) localStorage.removeItem(COPY_GUARD_KEY)
    else localStorage.setItem(COPY_GUARD_KEY, oldHours)
  }
}
