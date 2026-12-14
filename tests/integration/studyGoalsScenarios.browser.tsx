import React, { act, useRef, useState } from 'react'
import type { Root } from 'react-dom/client'
import { ExternalStudy } from '../../src/components/ExternalStudy'
import { DictionaryOverlay } from '../../src/components/DictionaryOverlay'
import { useDictionaryShortcut } from '../../src/hooks/useDictionaryShortcut'
import { StudyGoalControl } from '../../src/components/StudyGoalControl'
import { MarkdownViewer } from '../../src/components/MarkdownViewer'
import { readGoals } from '../../src/utils/studyGoal'
import { STUDY_TICK_EVENT } from '../../src/utils/studyActivity'
import { overlayHost } from '../../src/utils/overlayHost'
import { SettingsModal } from '../../src/components/SettingsModal'
import { ToolSettingsContext } from '../../src/components/ToolSettingsContext'
import { useReadingPosition } from '../../src/hooks/useReadingPosition'

declare const require: any
export async function runStudyGoalsScenarios(root: Root, api: any) {
  const previous = { ...api },
    ipc = require('electron').ipcRenderer
  const check = (v: unknown, message: string) => {
    if (!v) throw new Error(message)
  }
  const render = (node: React.ReactNode) => act(async () => root.render(node))
  const wait = () =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80))
    })
  const button = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
      (item) => item.textContent?.trim() === text
    )
  const click = async (target: HTMLElement | null | undefined) => {
    check(target, 'Missing button')
    await act(async () => target!.click())
    await wait()
  }
  const select = async (target: HTMLSelectElement, value: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        'value'
      )!.set!.call(target, value)
      target.dispatchEvent(new Event('change', { bubbles: true }))
    })
  const style = document.createElement('style')
  style.textContent = await ipc.invoke('video-import-styles')
  document.head.append(style)
  const commands: string[] = []
  let state: any = { status: 'idle', courseCode: null, seconds: 0 }
  api.getExternalStudy = async () => state
  api.commandExternalStudy = async (command: any) => {
    commands.push(command.type)
    state =
      command.type === 'start'
        ? { status: 'running', courseCode: command.courseCode, seconds: 65 }
        : command.type === 'stop'
          ? { status: 'idle', courseCode: null, seconds: 0 }
          : state
    return state
  }
  let manual = 0
  api.getSettings = async () => ({
    courses: {},
    apiKeys: [],
    apiKey: '',
    model: 'synthetic'
  })
  api.addManualStudyTime = async () => {
    manual++
  }
  api.offlineTranslationStatus = async () => ({
    installed: false,
    installing: false
  })
  api.lookupDictionary = async (query: string, direction: string) => ({
    query,
    direction,
    entries: [],
    suggestions: []
  })
  const courses: any = [
    { code: 'TEST', name: 'Corso di prova', color: '#256c50' }
  ]
  function Offline() {
    const [open, setOpen] = useState(true)
    const [settings, setSettings] = useState(false)
    const dictionary = useDictionaryShortcut()
    const settingsProps: any = {
      show: settings,
      onClose: () => setSettings(false),
      initialSection: 'translation',
      inputApiKeys: [],
      inputApiKeyQuotaGroups: [],
      activeKeyIdx: 0,
      autoRotate: true,
      autoProcessOnImport: false,
      inputModel: 'synthetic',
      newKeyInput: '',
      keyTestStates: {},
      isSaving: false,
      publishingEnabled: false,
      publishingRepoUrl: '',
      publishingToken: '',
      publishingStatus: null
    }
    return (
      <ToolSettingsContext.Provider
        value={{ isOpen: settings, open: () => setSettings(true) }}
      >
        <ExternalStudy
          open={open}
          onClose={() => setOpen(false)}
          onOpen={() => setOpen(true)}
          courses={courses}
        />
        {dictionary.isOpen && <DictionaryOverlay onClose={dictionary.close} />}
        <SettingsModal {...settingsProps} />
      </ToolSettingsContext.Provider>
    )
  }
  const key = 'lezionify.study-goals.v1:goal-fixture'
  const old = localStorage.getItem(key)
  localStorage.removeItem(key)
  let language = 'it',
    focus = false,
    active = true
  const markdown =
    '## 1. Argomento\n\n' +
    Array.from(
      { length: 10 },
      (_, i) =>
        `Paragrafo ${i + 1}. ` +
        'Questo testo di prova serve a misurare un traguardo durante una sessione di studio. '.repeat(
          5
        )
    ).join('\n\n')
  function Reader() {
    const viewport = useRef<HTMLDivElement>(null)
    useReadingPosition(viewport, 'goal-fixture', markdown, true)
    return (
      <div style={{ padding: 20 }}>
        <StudyGoalControl
          lectureId="goal-fixture"
          language={language}
          markdown={markdown}
          rootRef={viewport}
          focus={focus}
          active={active}
        />
        <div
          ref={viewport}
          data-testid="goal-reader"
          style={{
            height: 400,
            overflow: 'auto',
            marginTop: 16,
            padding: 12,
            border: '1px solid #bbb'
          }}
        >
          <MarkdownViewer content={markdown} />
        </div>
      </div>
    )
  }
  try {
    await render(<Offline />)
    await wait()
    check(
      document.querySelector('dialog:modal'),
      'Offline must use native modal'
    )
    check(
      (document.querySelector('.external-study-manual-card') as HTMLElement)
        .hidden,
      'Manual form must not peek below timer'
    )
    for (const size of [
      { width: 1440, height: 900 },
      { width: 768, height: 720 },
      { width: 390, height: 700 }
    ]) {
      await ipc.invoke('feature-test-window-size', size)
      await wait()
      const reduce = button('↘ Riduci e continua')!
      const bounds = reduce.getBoundingClientRect()
      check(
        bounds.top >= 0 &&
          bounds.right <= innerWidth &&
          bounds.bottom <= innerHeight,
        'Reduce clipped'
      )
      check(
        document.querySelector('.external-study-focus')!.scrollHeight <=
          innerHeight + 1,
        'Offline outer viewport overflows'
      )
      await ipc.invoke(
        'capture-video-import',
        `audit-offline-timer-${size.width}`
      )
    }
    await click(button('Aggiungi minuti'))
    check(
      !(document.querySelector('.external-study-manual-card') as HTMLElement)
        .hidden,
      'Manual tab not shown'
    )
    check(
      (document.querySelector('.external-study-center') as HTMLElement).hidden,
      'Timer must be hidden in manual tab'
    )
    const input = document.querySelector<HTMLInputElement>(
      '.external-study-manual-form input[type="number"]'
    )!
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )!.set!.call(input, '25')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await click(button('Timer'))
    await click(button('Aggiungi minuti'))
    check(input.value === '25', 'Manual draft lost when switching tabs')
    await click(button('Salva Sessione'))
    check(manual === 1, 'Manual time not saved')
    await ipc.invoke('capture-video-import', 'audit-offline-manual-390')
    document.documentElement.setAttribute('data-theme', 'dark')
    await ipc.invoke('capture-video-import', 'audit-offline-manual-dark')
    document.documentElement.removeAttribute('data-theme')
    await click(button('Timer'))
    await act(async () =>
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 't',
          ctrlKey: true,
          bubbles: true,
          cancelable: true
        })
      )
    )
    await wait()
    const overlay = document.querySelector<HTMLElement>(
      '[data-dictionary-overlay]'
    )!
    check(
      overlay?.closest('dialog:modal'),
      'Ctrl+T overlay must be inside native modal top layer'
    )
    check(
      overlayHost() === document.querySelector('dialog:modal'),
      'Settings host must also use the modal top layer'
    )
    check(
      document.activeElement?.matches('textarea'),
      'Translator input must receive focus in Offline'
    )
    await ipc.invoke('capture-video-import', 'audit-offline-translator')
    const phrase = document.querySelector<HTMLTextAreaElement>(
      '.dictionary-original'
    )!
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value'
      )!.set!.call(phrase, 'Una frase sintetica')
      phrase.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await wait()
    await click(button('Apri Impostazioni traduttore'))
    check(
      document
        .querySelector('.settings-modal-overlay')
        ?.closest('dialog:modal'),
      'Translator settings must be in native top layer'
    )
    check(
      document.activeElement?.closest('.settings-modal-content'),
      'Translator settings must receive focus'
    )
    await click(button('Chiudi'))
    check(
      document.activeElement?.matches('textarea'),
      'Translator focus must return after closing settings'
    )
    await act(async () => {
      await ipc.invoke('nov27-screenshot-escape')
    })
    check(
      !document.querySelector('[data-dictionary-overlay]') &&
        document.querySelector('dialog:modal'),
      'Escape must close only translator'
    )
    await select(
      document.querySelector<HTMLSelectElement>(
        '[aria-label="Corso dello studio esterno"]'
      )!,
      'TEST'
    )
    await click(button('Inizia studio'))
    await click(button('↘ Riduci e continua'))
    check(
      document.querySelector('.external-study-mini') &&
        !commands.includes('stop'),
      'Reduce must preserve running timer'
    )
    await render(null)

    await ipc.invoke('feature-test-window-size', { width: 1240, height: 820 })
    await render(<Reader />)
    await wait()
    await click(button('◎ Imposta obiettivo'))
    await select(
      document.querySelector<HTMLSelectElement>('.study-goal-dialog select')!,
      'half'
    )
    await click(button('Imposta obiettivo'))
    check(
      readGoals('goal-fixture').at(-1)?.anchor.index === 4,
      'Half lesson must end at paragraph five'
    )
    check(
      document
        .querySelector('.study-goal-line')
        ?.textContent?.includes('OBIETTIVO DI OGGI'),
      'Goal line missing'
    )
    document.querySelector<HTMLElement>(
      '[data-testid="goal-reader"]'
    )!.scrollTop = 320
    await wait()
    await ipc.invoke('capture-video-import', 'audit-goal-preview')
    document.documentElement.setAttribute('data-theme', 'dark')
    await ipc.invoke('capture-video-import', 'audit-goal-dark')
    document.documentElement.removeAttribute('data-theme')
    await render(null)
    focus = true
    await render(<Reader />)
    await wait()
    check(
      document.querySelector('.study-goal-line'),
      'Goal must survive preview to Focus remount'
    )
    await click(document.querySelector('.study-goal-line'))
    await click(button('Segna come raggiunto'))
    check(
      readGoals('goal-fixture').at(-1)?.method === 'manual',
      'Manual completion not persisted'
    )
    await click(button('Annulla completamento'))
    check(
      readGoals('goal-fixture').at(-1)?.status === 'active',
      'Undo completion failed'
    )
    await click(button('Sposta / imposta un altro obiettivo'))
    await select(
      document.querySelector<HTMLSelectElement>('.study-goal-dialog select')!,
      'end'
    )
    await click(button('Imposta obiettivo'))
    check(
      readGoals('goal-fixture')[0].status === 'superseded',
      'Replaced goal not retained separately'
    )
    check(
      document.querySelector('.study-goal-end-space'),
      'Final goal needs scrollable space'
    )
    const viewport = document.querySelector<HTMLElement>(
      '[data-testid="goal-reader"]'
    )!
    viewport.scrollTop = viewport.scrollHeight
    await wait()
    check(
      document.querySelector('.study-goal-line')!.getBoundingClientRect()
        .bottom < viewport.getBoundingClientRect().top,
      'End line cannot be passed'
    )
    const hasFocus = document.hasFocus,
      now = performance.now.bind(performance)
    let time = now()
    document.hasFocus = () => true
    performance.now = () => time
    const ticks = async (count: number) => {
      for (let i = 0; i < count; i++)
        await act(async () => {
          time += 1000
          document.dispatchEvent(
            new CustomEvent(STUDY_TICK_EVENT, {
              detail: { lectureId: 'goal-fixture', seconds: 1 }
            })
          )
        })
    }
    try {
      await ticks(20)
      check(
        readGoals('goal-fixture').at(-1)?.status === 'active',
        'Goal completed before 30 seconds'
      )
      active = false
      await render(<Reader />)
      await ticks(1)
      active = true
      await render(<Reader />)
      await ticks(29)
      check(
        document.querySelector('.study-goal-line')!.getBoundingClientRect()
          .bottom < viewport.getBoundingClientRect().top,
        'Pausing must not move reading position'
      )
      check(
        readGoals('goal-fixture').at(-1)?.status === 'active',
        'Pause did not reset the 30 second dwell'
      )
      await ticks(2)
      check(
        readGoals('goal-fixture').at(-1)?.method === 'automatic',
        '30 continuous foreground seconds must complete goal'
      )
    } finally {
      document.hasFocus = hasFocus
      performance.now = now
    }
    await click(button('✓ Obiettivo raggiunto'))
    check(
      document.querySelector('summary')?.textContent?.includes('1/1'),
      'Replaced goals must be excluded from success ratio'
    )
    await ipc.invoke('capture-video-import', 'audit-goal-history')
    await click(button('Annulla completamento'))
    await click(document.querySelector('[aria-label="Chiudi obiettivo"]'))
    await render(null)
    const saved = readGoals('goal-fixture')
    saved[saved.length - 1].day = '2026-01-01'
    localStorage.setItem(key, JSON.stringify(saved))
    await render(<Reader />)
    await wait()
    await click(button('◎ Obiettivo precedente'))
    await click(button('Riprendi questo obiettivo oggi'))
    check(
      readGoals('goal-fixture').at(-1)?.day !== '2026-01-01',
      'Previous day must require explicit resume'
    )
    language = 'en'
    await render(<Reader />)
    await wait()
    check(
      document.querySelector('.study-goal-line'),
      'Matching section must align goal across languages'
    )
  } finally {
    await render(null)
    Object.assign(api, previous)
    style.remove()
    document.documentElement.removeAttribute('data-theme')
    if (old === null) localStorage.removeItem(key)
    else localStorage.setItem(key, old)
    localStorage.removeItem('lezionify.reading.v1:goal-fixture')
    await ipc.invoke('feature-test-window-size', false)
  }
}
