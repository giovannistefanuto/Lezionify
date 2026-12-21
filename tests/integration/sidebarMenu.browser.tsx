import React, { act } from 'react'
import type { Root } from 'react-dom/client'
import { Sidebar } from '../../src/components/Sidebar'
import { SessionDialog } from '../../src/components/sessione/SessionDialog'
declare const require: any

/** Focus must not scroll a long host document and immediately dismiss its menu. */
export async function runSidebarMenuScenario(root: Root) {
  const style = document.createElement('style')
  style.textContent = await require('electron').ipcRenderer.invoke('video-import-styles')
  document.head.append(style)
  await act(async () => root.render(<SessionDialog title="Sessione" workspace alignSidebar onClose={() => {}}>Calendario</SessionDialog>))
  const workspace = document.querySelector('dialog')!
  if (workspace.matches(':modal')) throw new Error('Sessione blocks the visible sidebar with a modal dialog')
  await act(async () => root.render(null))
  await act(async () => root.render(<SessionDialog title="Modifica appello" onClose={() => {}}>Editor</SessionDialog>))
  if (!document.querySelector('dialog')?.matches(':modal')) throw new Error('Session editors must protect an unfinished edit')
  await act(async () => root.render(null))
  let navigations = 0
  await act(async () => root.render(<div className="app-shell">
    <Sidebar onNavigate={() => { navigations++ }} mainView="archive" setMainView={() => {}} selectedCourse="tutti" setSelectedCourse={() => {}}
      selectedStudyStatus="tutti" setSelectedStudyStatus={() => {}} totalLecturesCount={0}
      coursesWithCounts={[]} archivedCourseCodes={['B']} getCourseLecturesCount={() => 1}
      onCourseArchive={() => {}} onOpenSessione={() => {}} onOpenSettings={() => {}} hasConfiguredKey
      onOpenUsbRecorder={() => {}} onOpenRepetitions={() => {}} onOpenExternalStudy={() => {}}
      onOpenCourseChat={() => {}} onOpenQuickCapture={() => {}} onOpenLogViewer={() => {}}
      isUsbConnected
      onRefreshStats={() => {}} isCollapsed={false} onToggleCollapse={() => {}}
      theme="light" onToggleTheme={() => {}} onOpenCourseManagement={() => {}} />
    <div style={{ height: 2500 }} aria-hidden="true" />
  </div>))
  window.scrollTo(0, 270)
  if (window.scrollY < 250) throw new Error('Sidebar fixture must scroll')
  const failures: string[] = []
  for (const name of ['repetition-overlay', 'quick-capture-backdrop']) {
    const overlay = document.createElement('div')
    overlay.className = name
    overlay.setAttribute('role', 'dialog')
    document.body.append(overlay)
    const rect = document.querySelector('.sidebar')!.getBoundingClientRect()
    if (rect.top !== 0 || rect.bottom < innerHeight - 1) failures.push(name + ' top=' + rect.top)
    overlay.remove()
  }
  window.scrollTo(0, 0)
  const key = 'lezionify:music-source:v1'
  const saved = localStorage.getItem(key)
  localStorage.setItem(key, 'youtube')
  await act(async () => document.querySelector<HTMLButtonElement>('.music-launch-button')!.click())
  await act(async () => document.querySelector<HTMLButtonElement>('.youtube-collection-card')!.click())
  if (!document.querySelector('.music-dialog') || navigations !== 1) failures.push('music closed or navigated')
  await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
  if (saved === null) localStorage.removeItem(key)
  else localStorage.setItem(key, saved)
  navigations = 0
  if (failures.length) throw new Error(failures.join(', '))
  const pause = document.querySelector<HTMLButtonElement>('.home-pause-button')!
  const session = document.querySelector('.session-sidebar-button')!
  const usbBtn = document.querySelector<HTMLButtonElement>('[aria-label="Apri registratore USB"]')!
  const usb = usbBtn.getBoundingClientRect()
  const tablet = document.querySelector('[aria-label="Studio su tablet / libro"]')!.getBoundingClientRect()
  if (!(usb.left < tablet.left && usb.top < tablet.top)) throw new Error('Audio must be top-left and Tablet/libro bottom-right in the study grid')
  const usbDot = usbBtn.querySelector('.usb-indicator-dot')!.getBoundingClientRect()
  const usbLabel = usbBtn.querySelector('.sidebar-action-label')!.getBoundingClientRect()
  if (usbDot.left < usbLabel.right) throw new Error(`USB dot overlaps Audio label: dot.left=${usbDot.left}, label.right=${usbLabel.right}`)
  const toolsSummary = document.querySelector<HTMLElement>('.sidebar-tools > summary')!.getBoundingClientRect()
  if (Math.abs(toolsSummary.height - usb.height) > 1) throw new Error(`Strumenti height mismatch: tools=${toolsSummary.height}, audio=${usb.height}`)
  for (const label of document.querySelectorAll<HTMLElement>('.sidebar-activity-nav .sidebar-action-label')) {
    if (label.scrollWidth > label.clientWidth + 1) throw new Error(`Sidebar action label overflows: ${label.textContent}`)
  }
  await require('electron').ipcRenderer.invoke('capture-video-import', 'audit-sidebar-order')
  if (!pause.classList.contains('settings-gear-btn') || !pause.closest('.sidebar-activity-nav') || !session.closest('.sidebar-activity-nav') || document.querySelector('.sidebar-music-access .home-pause-button')) throw new Error('Home pause must live in the activity navigation with the standard button style')
  await act(async () => (session as HTMLButtonElement).click())
  if (navigations !== 1) throw new Error('Sessione must replace the previously open menu section')
  window.scrollTo(0, 0)
  await new Promise(resolve => setTimeout(resolve, 40))
  const trigger = document.querySelector<HTMLButtonElement>('[title="(B)"]')!
  if (!trigger) throw new Error('Archived fixture missing')
  await act(async () => {
    trigger.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
  })
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 60)) })
  const label = document.querySelector('[role="menuitem"]')?.textContent
  if (label !== 'Ripristina corso') throw new Error(`Archived menu dismissed by focus: label=${label ?? 'missing'}, scrollY=${window.scrollY}`)
  if (window.scrollY !== 0) throw new Error('Opening the menu scrolled the document')
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
  if (document.querySelector('[role="menu"]')) throw new Error('Escape did not dismiss the menu')
  await act(async () => root.render(null))
  style.remove()
}
