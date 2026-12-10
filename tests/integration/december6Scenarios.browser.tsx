import React, { act, useState } from 'react'
import type { Root } from 'react-dom/client'
import { SessionWorkspace } from '../../src/components/sessione/SessionWorkspace'
import { SessionDialog } from '../../src/components/sessione/SessionDialog'
import { ExternalStudy } from '../../src/components/ExternalStudy'
import {
  MathRepairControl,
  MathRepairSettings
} from '../../src/components/MathRepair'
import { studySurfaceExclusions } from '../../src/utils/studyActivity'

declare const require: any
export async function runDecember6Scenarios(root: Root, api: any) {
  const previousTheme = document.documentElement.getAttribute('data-theme')
  const previous = { ...api },
    ipc = require('electron').ipcRenderer
  const render = (node: React.ReactNode) => act(async () => root.render(node))
  const wait = (ms = 70) =>
    act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms))
    })
  const check = (v: unknown, message: string) => {
    if (!v) throw new Error(message)
  }
  const button = (text: string) =>
    [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(text)
    )!
  const click = async (element: Element) => {
    check(element, 'Control missing')
    await act(async () => (element as HTMLElement).click())
    await wait()
  }
  const type = async (
    element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
    value: string
  ) => {
    const proto =
      element instanceof HTMLInputElement
        ? HTMLInputElement.prototype
        : element instanceof HTMLSelectElement
          ? HTMLSelectElement.prototype
          : HTMLTextAreaElement.prototype
    await act(async () => {
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(element, value)
      element.dispatchEvent(
        new Event(element instanceof HTMLSelectElement ? 'change' : 'input', {
          bubbles: true
        })
      )
    })
    await wait()
  }
  const savedWorkspace = localStorage.getItem('lezionify:session-workspace')
  localStorage.removeItem('lezionify:session-workspace')
  let notes = {
      notes: 'Appunti sintetici della sessione',
      todos: [],
      updatedAt: ''
    },
    external: any = { status: 'idle', seconds: 0, courseCode: null }
  let autoRepair = false,
    repairCalls = 0,
    updated = ''
  let externalFailure = false
  const externalCommands: string[] = []
  const settings: any = {
    ...(await api.getSettings()),
    courses: { GAME: { code: 'GAME', name: 'Game Theory', color: '#528a75' } }
  }
  Object.assign(api, {
    getSessionNotes: async () => structuredClone(notes),
    saveSessionNotes: async (value: any) => {
      notes = structuredClone(value)
    },
    getExternalStudy: async () => {
      if (getExternalFailure) throw new Error('Transient poll failure')
      return { ...external }
    },
    commandExternalStudy: async (command: any) => {
      externalCommands.push(command.type)
      if (externalFailure) throw new Error('Synthetic disk failure')
      external = {
        ...external,
        status:
          command.type === 'start' || command.type === 'resume'
            ? 'running'
            : command.type === 'pause'
              ? 'paused'
              : 'idle',
        courseCode: command.courseCode || external.courseCode
      }
      if (command.type === 'discard') external = { status: 'idle', seconds: 0, courseCode: null }
      return { ...external }
    },
    getMathRepairStatus: async () => ({}),
    repairLectureMath: async () => {
      repairCalls++
      return { success: true, markdown: '# Corrected', changed: 1 }
    },
    getSettings: async () => ({
      ...settings,
      autoRepairMathAfterTranslation: autoRepair
    }),
    saveSettings: async (value: any) => {
      autoRepair = value.autoRepairMathAfterTranslation
      return { ...settings, ...value }
    }
  })
  const draft: any = {
    id: 'dec6',
    name: 'Sessione invernale',
    start: '2026-12-01',
    end: '2027-02-28',
    courses: [
      {
        code: 'GAME',
        paths: [
          {
            id: 'total',
            kind: 'total',
            name: 'Totale',
            steps: [
              {
                id: 'step',
                label: 'Scritto',
                completed: false,
                appointments: [{ id: 'exam', date: '2026-12-10' }]
              }
            ]
          }
        ]
      }
    ],
    plans: [
      {
        id: 'main',
        name: 'Principale',
        choices: [
          { course: 'GAME', pathId: 'total', appointments: ['exam'], locks: [] }
        ]
      }
    ],
    unavailable: [
      {
        id: 'off',
        start: '2026-12-07',
        end: '2026-12-08',
        label: 'Viaggio',
        excludeStudy: true,
        blocking: false
      }
    ]
  }
  function Workspace() {
    const [archive, setArchive] = useState<any>({
      version: 1,
      revision: 0,
      activeSessionId: null,
      commands: [],
      sessions: [{ draft, attempts: [] }]
    })
    return (
      <main className="app-shell dark-theme">
        <aside className="sidebar">
          <h2>Lezionify</h2>
        </aside>
        <SessionDialog
          title="Sessione"
          workspace
          alignSidebar
          onClose={() => {}}
        >
          <SessionWorkspace
            archive={archive}
            settings={settings}
            today="2026-12-06"
            busy={false}
            error=""
            onApply={async (action) => {
              if (action.type === 'save')
                setArchive({
                  ...archive,
                  sessions: [{ draft: action.draft, attempts: [] }],
                  revision: archive.revision + 1
                })
              return true
            }}
          />
        </SessionDialog>
      </main>
    )
  }
  let savedNotifications = 0
  let getExternalFailure = false
  function Timer() {
    const [open, setOpen] = useState(true)
    return (
      <main className="app-shell dark-theme">
        <ExternalStudy
          open={open}
          onClose={() => setOpen(false)}
          onOpen={() => setOpen(true)}
          courses={Object.values(settings.courses)}
          onSessionSaved={() => {
            savedNotifications++
          }}
        />
      </main>
    )
  }
  try {
    await ipc.invoke('feature-test-window-size', { width: 1440, height: 900 })
    await render(<Workspace />)
    await wait()
    check(
      document
        .querySelector('.session-note')
        ?.textContent?.includes('2 giorni utili'),
      'Countdown must exclude free days'
    )
    check(
      document
        .querySelector('.session-day-off')
        ?.textContent?.includes('Viaggio'),
      'Calendar must show named free days'
    )
    const calendar = document.querySelector('.session-layout')!,
      notesBlock = document.querySelector('.session-notes')!
    check(
      Boolean(
        calendar.compareDocumentPosition(notesBlock) &
        Node.DOCUMENT_POSITION_FOLLOWING
      ),
      'Notes must follow the calendar'
    )
    await ipc.invoke('capture-video-import', 'dec6-calendar')
    document.documentElement.setAttribute('data-theme', 'light')
    document.querySelector('.app-shell')?.classList.remove('dark-theme')
    await wait()
    await ipc.invoke('capture-video-import', 'dec6-calendar-light')
    document.documentElement.setAttribute('data-theme', 'dark')
    document.querySelector('.app-shell')?.classList.add('dark-theme')
    await click(document.querySelector('.session-notes > summary')!)
    const editor = document.querySelector<HTMLTextAreaElement>(
        '.session-notes textarea'
      )!,
      dialog = document.querySelector<HTMLDialogElement>('.session-docked')!
    check(editor.spellcheck === false, 'Session notes must disable spellcheck')
    await type(editor, 'Promemoria sintetico da conservare')
    editor.focus()
    check(
      dialog.scrollHeight > dialog.clientHeight,
      'Expanded notes must allow page scrolling'
    )
    dialog.scrollTop = dialog.scrollHeight
    await wait()
    await ipc.invoke('capture-video-import', 'dec6-notes')
    dialog.scrollTop = 0
    await wait()
    check(
      document.activeElement === editor,
      'Page scrolling must preserve writing focus'
    )
    check(
      editor.value === 'Promemoria sintetico da conservare',
      'Page scrolling must retain notes'
    )
    await click(button('Giorni liberi'))
    await wait()
    const fields =
      document.querySelectorAll<HTMLInputElement>('dialog:modal input')
    await type(fields[0], '2026-12-06')
    await type(fields[1], '2026-12-06')
    await type(fields[2], 'Riposo')
    await click(button('Aggiungi giorno libero'))
    check(
      document
        .querySelector('.session-note')
        ?.textContent?.includes('1 giorno utile'),
      'Saving free day must update countdown'
    )
    await ipc.invoke('capture-video-import', 'dec6-days-off')
    await click(document.querySelector('dialog:modal [aria-label^="Chiudi"]')!)
    await ipc.invoke('feature-test-window-size', { width: 900, height: 700 })
    await wait()
    check(
      dialog.scrollWidth <= dialog.clientWidth + 1,
      'Sessione must not overflow horizontally at its supported minimum width'
    )
    await ipc.invoke('capture-video-import', 'dec6-session-narrow')
    await render(<Timer />)
    await wait()
    await type(document.querySelector('select')!, 'GAME')
    await click(button('Inizia studio'))
    check(
      studySurfaceExclusions().includes('external-study'),
      'External timer must suspend concurrent reader credits'
    )
    external.seconds = 125
    await wait(1050)
    check(
      document.querySelector('output')?.textContent === '00:02:05',
      'Timer must show saved course duration'
    )
    await ipc.invoke('capture-video-import', 'dec6-tablet-focus')
    check(
      document.querySelector('.external-study-focus')?.matches(':modal'),
      'External full focus must use native top layer'
    )
    await ipc.invoke('feature-test-window-size', { width: 390, height: 740 })
    await wait()
    await ipc.invoke('capture-video-import', 'dec6-tablet-narrow')
    check(
      document.querySelector('.external-study-focus')!.scrollWidth <=
        document.querySelector('.external-study-focus')!.clientWidth + 1,
      'External focus must fit a narrow viewport'
    )
    await ipc.invoke('feature-test-window-size', { width: 900, height: 700 })
    await click(button('Riduci'))
    check(
      document.querySelector('.external-study-mini'),
      'Timer must remain available when minimized'
    )
    await click(button('Pausa'))
    check(
      !document.querySelector('[data-external-study-running]'),
      'Pause must stop external credits'
    )
    await click(button('Riprendi'))
    await click(button('Termina e salva'))
    check(
      !document.querySelector('.external-study-mini'),
      'Stop must dismiss minimized timer'
    )
    const mountTimer = async (status: 'idle' | 'paused' | 'running') => {
      await render(null)
      external = { status, seconds: status === 'idle' ? 0 : 125, courseCode: status === 'idle' ? null : 'GAME' }
      await render(<Timer />); await wait()
    }
    const closeTimer = () => click(document.querySelector('[aria-label="Chiudi studio su tablet o libro"]')!)
    await mountTimer('idle')
    const beforeIdle = externalCommands.length
    await closeTimer()
    check(!document.querySelector('.external-study-focus') && externalCommands.length === beforeIdle, 'Idle close must exit without changing history')
    await mountTimer('running')
    await closeTimer()
    check(document.querySelector('[role="alertdialog"]') && external.status === 'running', 'Running close must ask before saving or deleting')
    await ipc.invoke('feature-test-window-size', { width: 390, height: 740 })
    await ipc.invoke('capture-video-import', 'dec6-dec8-tablet-confirm-narrow')
    const focusPanel = document.querySelector<HTMLElement>('.external-study-focus')!
    check(focusPanel.scrollWidth <= focusPanel.clientWidth + 1, 'Close confirmation must fit narrow viewport')
    await click(button('Continua studio'))
    check(external.status === 'running' && !document.querySelector('[role="alertdialog"]'), 'Cancel confirmation must preserve timer')
    await act(async () => focusPanel.dispatchEvent(new Event('cancel', { cancelable: true })))
    await wait()
    check(document.querySelector('[role="alertdialog"]'), 'Escape must also ask before closing an active timer')
    await click(button('No, elimina ed esci'))
    check(externalCommands.at(-1) === 'discard' && !document.querySelector('.external-study-focus') && !document.querySelector('.external-study-mini'), 'No must delete current time and exit')
    await mountTimer('paused')
    await closeTimer()
    check(document.querySelector('[role="alertdialog"]'), 'Paused unsaved timer must ask before closing')
    externalFailure = true
    await click(button('Sì, salva ed esci'))
    check(document.querySelector('.external-study-focus:modal') && document.querySelector('[role="alert"]'), 'Failed save must keep confirmation open with retry')
    await ipc.invoke('capture-video-import', 'dec6-dec8-tablet-save-error')
    externalFailure = false
    await click(button('Sì, salva ed esci'))
    check(externalCommands.at(-1) === 'stop' && external.seconds === 125 && !document.querySelector('.external-study-focus'), 'Yes must save paused time before exiting')
    await mountTimer('running')
    await click(button('Riduci'))
    await click(button('Annulla / elimina'))
    check(document.querySelector('.external-study-focus:modal') && document.querySelector('[role="alertdialog"]'), 'Mini timer delete must open confirmation in native focus')
    await click(button('Continua studio'))
    await click(button('Annulla / elimina'))
    await click(button('Elimina tempo ed esci'))
    check(external.status === 'idle' && external.seconds === 0 && !document.querySelector('.external-study-mini'), 'Explicit delete must discard and dismiss timer')
    check(savedNotifications >= 2, 'External timer must notify stats refresh after stop and discard')
    await render(null)
    getExternalFailure = true
    external = { status: 'idle', seconds: 0, courseCode: null }
    await render(<Timer />); await wait()
    check(Boolean(document.querySelector('[role="alert"]')), 'Initial poll failure must display alert')
    await closeTimer()
    check(!document.querySelector('.external-study-focus') && !document.querySelector('.external-study-mini'), 'Idle close must succeed even after initial poll failure without ghost mini widget')
    getExternalFailure = false
    await render(null)
    external = { status: 'paused', seconds: 42, courseCode: 'GAME', pauseReason: 'system' }
    await render(<Timer />); await wait()
    check(Boolean(document.querySelector('[role="status"]')?.textContent?.includes('PC sospeso')), 'System auto-pause must explain why timer paused')
    await ipc.invoke('feature-test-window-size', { width: 900, height: 700 })
    await render(
      <div>
        <MathRepairControl
          lectureId="fixture"
          language="en"
          disabled={false}
          onUpdated={(value) => {
            updated = value
          }}
        />
        <MathRepairSettings />
      </div>
    )
    await wait()
    await click(button('Correggi formule'))
    check(
      repairCalls === 1 && updated === '# Corrected',
      'Manual formula repair must update current language'
    )
    await click(document.querySelector('input[type="checkbox"]')!)
    check(
      autoRepair === true,
      'Automatic formula repair requires explicit saved opt-in'
    )
    await ipc.invoke('capture-video-import', 'dec6-math-repair')
    let resolveRepair: any
    api.repairLectureMath = () =>
      new Promise((resolve) => {
        resolveRepair = resolve
      })
    await render(
      <MathRepairControl
        lectureId="old"
        language="it"
        disabled={false}
        onUpdated={(value) => {
          updated = value
        }}
      />
    )
    await wait()
    await click(button('Correggi formule'))
    await render(
      <MathRepairControl
        lectureId="new"
        language="en"
        disabled={false}
        onUpdated={(value) => {
          updated = value
        }}
      />
    )
    await wait()
    await act(async () =>
      resolveRepair({ success: true, markdown: 'Stale result', changed: 1 })
    )
    await wait()
    check(
      updated === '# Corrected',
      'A late repair must not overwrite another lecture or language'
    )
  } finally {
    await render(null)
    Object.keys(api).forEach((key) => delete api[key])
    Object.assign(api, previous)
    if (savedWorkspace === null)
      localStorage.removeItem('lezionify:session-workspace')
    else localStorage.setItem('lezionify:session-workspace', savedWorkspace)
    if (previousTheme === null)
      document.documentElement.removeAttribute('data-theme')
    else document.documentElement.setAttribute('data-theme', previousTheme)
    await ipc.invoke('feature-test-window-size', false)
  }
}
