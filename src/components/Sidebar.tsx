import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MusicButton } from './MusicButton'
import { announceMenuNavigation } from '../utils/menuNavigation'
import { HomePause } from './HomePause'
import { CollectionNavigation } from './CollectionNavigation'
import type { CourseDefinition } from '../../shared/archive'
import { formatCourseDisplayName } from '../utils/courseFormat'

interface SidebarProps {
  mainView: 'archive' | 'dashboard' | 'collections'
  setMainView: (view: 'archive' | 'dashboard' | 'collections') => void
  onOpenCollections?: (id?: string, archived?: boolean) => void
  selectedCollectionId?: string
  selectedCourse: string
  setSelectedCourse: (course: string) => void
  selectedStudyStatus: string
  setSelectedStudyStatus: (status: string) => void
  totalLecturesCount: number
  coursesWithCounts: string[]
  getCourseLecturesCount: (course: string) => number
  courses?: CourseDefinition[]
  archivedCourseCodes?: string[]
  isSavingCourseArchive?: boolean
  onCourseArchive?: (course: string, archived: boolean) => void
  onOpenSettings: () => void
  hasConfiguredKey: boolean
  onRefreshStats: () => void
  isCollapsed: boolean
  onToggleCollapse: () => void
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onOpenCourseManagement: () => void
  onOpenCourseChat?: () => void
  onOpenQuickCapture?: () => void
  onOpenSessione?: () => void
  onOpenExternalStudy?: () => void
  onNavigate?: () => void
  onSearch?: () => void
  sessioneOpen?: boolean
  onOpenLogViewer?: () => void
  onOpenUsbRecorder?: () => void
  onOpenRepetitions?: () => void
  isUsbConnected?: boolean
}

export function Sidebar({
  onOpenCollections,
  selectedCollectionId,
  mainView,
  setMainView,
  selectedCourse,
  setSelectedCourse,
  selectedStudyStatus,
  setSelectedStudyStatus,
  totalLecturesCount,
  coursesWithCounts,
  getCourseLecturesCount,
  courses: courseDefinitions = [],
  archivedCourseCodes = [],
  isSavingCourseArchive = false,
  onCourseArchive,
  onOpenSettings,
  hasConfiguredKey,
  onRefreshStats,
  isCollapsed,
  onToggleCollapse,
  theme,
  onToggleTheme,
  onOpenCourseManagement,
  onOpenCourseChat,
  onOpenQuickCapture,
  onOpenSessione,
  sessioneOpen,
  onNavigate,
  onSearch,
  onOpenLogViewer,
  onOpenUsbRecorder,
  onOpenRepetitions,
  onOpenExternalStudy,
  isUsbConnected
}: SidebarProps) {
  
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({})
  const [courseMenu, setCourseMenu] = useState<{
    course: string; x: number; y: number; trigger: HTMLButtonElement
  } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const archivedCourses = useMemo(() => new Set(archivedCourseCodes), [archivedCourseCodes])

  useEffect(() => {
    if (!courseMenu) return
    menuRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
    const dismiss = () => setCourseMenu(null)
    const outside = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) dismiss()
    }
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Tab') {
        dismiss()
        if (event.key === 'Escape') {
          event.preventDefault()
          courseMenu.trigger.focus()
        }
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', keyboard)
    window.addEventListener('resize', dismiss)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('blur', dismiss)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', keyboard)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('blur', dismiss)
    }
  }, [courseMenu])

  const openCourseMenu = (course: string, trigger: HTMLButtonElement, x: number, y: number) => {
    if (!onCourseArchive || isSavingCourseArchive ||
      (course === 'Senza corso' && !courseDefinitions.some(c => c.code === course))) return
    setCourseMenu({ course, trigger,
      x: Math.max(8, Math.min(x, window.innerWidth - 248)),
      y: Math.max(8, Math.min(y, window.innerHeight - 105)) })
  }

  const toggleFolder = (folder: string) => {
    setCollapsedFolders(prev => ({ ...prev, [folder]: !prev[folder] }))
  }

  // Build a simple 1-level folder tree by splitting courseCode on " / " or " - " (excluding course format codes)
  const courseTree = useMemo(() => {
    const tree: Record<string, string[]> = {}
    
    const allCourses = [...new Set([...coursesWithCounts,
      ...courseDefinitions.map(course => course.code), ...archivedCourseCodes])].sort()
    allCourses.filter(course => !archivedCourses.has(course)).forEach((course) => {
      let folder = ''
      if (course.includes('/')) {
        const parts = course.split('/')
        if (parts[0].trim()) {
          folder = parts[0].trim()
        }
      } else if (
        course.includes(' - ') &&
        !course.startsWith('(') &&
        !course.match(/^[A-Za-z0-9_-]{1,8}\s*-\s*/)
      ) {
        const parts = course.split(' - ')
        if (parts[0].trim()) {
          folder = parts[0].trim()
        }
      }

      if (!tree[folder]) tree[folder] = []
      tree[folder].push(course)
    })
    
    return { active: tree, archived: allCourses.filter(course => archivedCourses.has(course)) }
  }, [coursesWithCounts, courseDefinitions, archivedCourseCodes, archivedCourses])

  const renderCourse = (course: string, folder = '') => {
    let rawTitle = course
    if (folder && (course.startsWith(folder + '/') || course.startsWith(folder + ' - '))) {
      rawTitle = course.substring(folder.length + (course.includes('/') ? 1 : 3)).trim()
    }
    const displayTitle = formatCourseDisplayName(rawTitle, courseDefinitions)
    return (
      <button
        className={`course-button child-course ${selectedCourse === course ? 'is-active' : ''}`}
        key={course}
        onClick={() => {
          setSelectedCourse(course)
          if (archivedCourses.has(course)) setSelectedStudyStatus('tutti')
          if (mainView !== 'archive') setMainView('archive')
        }}
        onContextMenu={event => {
          event.preventDefault()
          openCourseMenu(course, event.currentTarget, event.clientX, event.clientY)
        }}
        onKeyDown={event => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault()
            const rect = event.currentTarget.getBoundingClientRect()
            openCourseMenu(course, event.currentTarget, rect.left, rect.bottom)
          }
        }}
        aria-haspopup={onCourseArchive && course !== 'Senza corso' ? 'menu' : undefined}
        title={displayTitle}
      >
        <span className="course-name-trunc">{displayTitle}</span>
        <span className="course-count-badge">{getCourseLecturesCount(course)}</span>
      </button>
    )
  }

  const renderFolder = (key: string, label: string, children: React.ReactNode) => (
    <div key={key} className="folder-group">
      <button className="folder-toggle" aria-expanded={!collapsedFolders[key]}
        onClick={() => toggleFolder(key)}>
        <span className="folder-icon" aria-hidden="true">{collapsedFolders[key] ? '📁' : '📂'}</span>
        <span className="folder-name">{label}</span>
      </button>
      {!collapsedFolders[key] && <div className="folder-children">{children}</div>}
    </div>
  )

  return (
    <aside className={`sidebar ${isCollapsed ? 'is-collapsed' : ''}`} onClickCapture={event => {
      // React also captures clicks from dialogs portalled outside the sidebar.
      if (!(event.target instanceof Element) || !event.currentTarget.contains(event.target)) return
      const target = event.target.closest('button')
      if (target && !target.matches('.sidebar-collapse-btn, .theme-toggle-btn, [aria-label="Apri Memo"]')) { announceMenuNavigation(); onNavigate?.() }
    }}>
      {/* Expanded Sidebar Header */}
      {!isCollapsed && (
        <div className="sidebar-header">
          <div className="sidebar-brand-row">
            <div className="brand">
              <span className="brand-mark">L</span>
              <span className="brand-title">Lezionify</span>
            </div>

            <div className="sidebar-brand-controls">
              {/* Animated Sun / Moon Theme Toggle */}
              <button
                className={`theme-toggle-btn is-${theme}`}
                onClick={onToggleTheme}
                title={theme === 'dark' ? 'Passa alla modalità giorno (Sole)' : 'Passa alla modalità notte (Luna)'}
                aria-label={theme === 'dark' ? 'Passa alla modalità giorno' : 'Passa alla modalità notte'}
              >
                <div className="theme-toggle-track">
                  <span className="theme-icon sun-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="5" fill="#facc15" stroke="#facc15" />
                      <line x1="12" y1="1" x2="12" y2="3" stroke="#facc15" />
                      <line x1="12" y1="21" x2="12" y2="23" stroke="#facc15" />
                      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke="#facc15" />
                      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" stroke="#facc15" />
                      <line x1="1" y1="12" x2="3" y2="12" stroke="#facc15" />
                      <line x1="21" y1="12" x2="23" y2="12" stroke="#facc15" />
                      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" stroke="#facc15" />
                      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" stroke="#facc15" />
                    </svg>
                  </span>
                  <span className="theme-icon moon-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="#93c5fd" stroke="#60a5fa" />
                    </svg>
                  </span>
                  <div className="theme-toggle-thumb" />
                </div>
              </button>

              <button
                className="sidebar-collapse-btn"
                onClick={onToggleCollapse}
                title="Comprimi barra laterale"
                aria-label="Comprimi barra laterale"
              >
                ‹
              </button>
            </div>
          </div>

          {/* Activity-based Navigation */}
          <div className="sidebar-activity-nav">
            <div className="sidebar-activity-section">
              <span className="sidebar-activity-heading">Studio</span>
              <div className="sidebar-action-group">
                {onOpenUsbRecorder && (
                  <button
                    type="button"
                    className="settings-gear-btn"
                    onClick={onOpenUsbRecorder}
                    title={isUsbConnected ? 'Acquisizione Registratore USB (collegato)' : 'Acquisizione Registratore USB'}
                    aria-label="Apri registratore USB"
                  >
                    <span className="sidebar-action-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" y1="19" x2="12" y2="22" />
                      </svg>
                    </span>
                    <span className="sidebar-action-label">Audio</span>
                    {isUsbConnected && <span className="usb-indicator-dot" title="Registratore collegato" aria-label="Registratore collegato" />}
                  </button>
                )}
                {onOpenRepetitions && (
                  <button
                    type="button"
                    className="settings-gear-btn"
                    onClick={onOpenRepetitions}
                    title="Ripasso orale (RIPETERE)"
                    aria-label="Apri Ripasso"
                  >
                    <span className="sidebar-action-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                        <path d="M3 3v5h5" />
                      </svg>
                    </span>
                    <span className="sidebar-action-label">Ripasso</span>
                  </button>
                )}
                <HomePause />
                {onOpenExternalStudy && (
                  <button
                    type="button"
                    className="settings-gear-btn"
                    onClick={onOpenExternalStudy}
                    title="Studio su tablet / libro"
                    aria-label="Studio su tablet / libro"
                  >
                    <span className="sidebar-action-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="9" />
                        <polyline points="12 7 12 12 15.5 14" />
                      </svg>
                    </span>
                    <span className="sidebar-action-label">Offline</span>
                  </button>
                )}
              </div>
            </div>

            <div className="sidebar-activity-section">
              <span className="sidebar-activity-heading">Pianifica e domande</span>
              <div className="sidebar-action-group">
                {onOpenSessione && (
                  <button
                    type="button"
                    className="settings-gear-btn session-sidebar-button"
                    onClick={onOpenSessione}
                    aria-pressed={Boolean(sessioneOpen)}
                    title="Sessione esami (Ctrl+Alt+S)"
                    aria-label="Apri Sessione"
                  >
                    <span className="sidebar-action-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                    </span>
                    <span className="sidebar-action-label">Sessione</span>
                  </button>
                )}
                {onOpenCourseChat && (
                  <button
                    type="button"
                    className="settings-gear-btn"
                    onClick={onOpenCourseChat}
                    title="Consulta il corso · ricerca nelle fonti (RAG)"
                    aria-label="Consulta il corso"
                  >
                    <span className="sidebar-action-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z" />
                      </svg>
                    </span>
                    <span className="sidebar-action-label">Chiedi</span>
                  </button>
                )}
                {onOpenQuickCapture && (
                  <button
                    type="button"
                    className="settings-gear-btn"
                    onClick={onOpenQuickCapture}
                    title="Memo (Ctrl+M o Ctrl+P)"
                    aria-label="Apri Memo"
                  >
                    <span className="sidebar-action-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 17v5" />
                        <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z" />
                      </svg>
                    </span>
                    <span className="sidebar-action-label">Memo</span>
                  </button>
                )}
                <details className="sidebar-tools" onKeyDown={event => {
                  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus() }
                }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false }}>
                  <summary title="Log di sistema e impostazioni">
                    <span className="sidebar-action-icon" aria-hidden="true">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="3" />
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                      </svg>
                    </span>
                    <span className="sidebar-action-label">Strumenti</span>
                    {!hasConfiguredKey && <span className="sidebar-tools-warning-dot" title="Nessuna chiave API configurata" aria-label="Nessuna chiave API configurata" />}
                    <svg className="sidebar-tools-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </summary>
                  <div onClick={event => { if (event.target instanceof Element && event.target.closest('button')) event.currentTarget.closest('details')?.removeAttribute('open') }}>
                    {onOpenLogViewer && <button type="button" onClick={onOpenLogViewer} title="Ctrl+Shift+L" aria-label="Apri log di sistema">📋 Log di sistema</button>}
                    <button type="button" onClick={onOpenSettings} aria-label="Apri impostazioni">⚙️ Impostazioni</button>
                  </div>
                </details>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsed Sidebar Header */}
      {isCollapsed && (
        <div className="sidebar-collapsed-header">
          <div className="brand-mark" title="Lezionify">
            L
          </div>
          <button
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            title="Espandi barra laterale"
            aria-label="Espandi barra laterale"
          >
            ›
          </button>
        </div>
      )}

      {!isCollapsed && (
        <>
          <div className="sidebar-music-access">
            <MusicButton prominent />
          </div>
          <div className="sidebar-search">
            <button type="button" className="sidebar-search-launch" onClick={() => { setMainView('archive'); onSearch?.() }} aria-label="Cerca lezioni" title="Cerca lezioni (Ctrl+K)">⌕ <span>Cerca lezioni</span><kbd>Ctrl+K</kbd></button>
          </div>

          <div className="view-toggle">
            <button
              className={mainView === 'archive' ? 'is-active' : ''}
              onClick={() => setMainView('archive')}
            >
              📚 Archivio
            </button>
            <button
              className={mainView === 'dashboard' ? 'is-active' : ''}
              onClick={() => {
                setMainView('dashboard')
                onRefreshStats()
              }}
            >
              📊 Statistiche
            </button>
          </div>

          <div className="sidebar-scrollable">
            <p className="sidebar-label">STATO STUDIO</p>
            <div className="study-filter-group">
              {(['tutti', 'da-studiare', 'in-corso', 'completata'] as const).map((st) => (
                <button
                  key={st}
                  className={`study-filter-btn ${selectedStudyStatus === st ? 'is-active' : ''}`}
                  onClick={() => {
                    if (archivedCourses.has(selectedCourse)) setSelectedCourse('tutti')
                    setSelectedStudyStatus(st)
                    if (mainView !== 'archive') setMainView('archive')
                  }}
                >
                  {st === 'tutti' && 'Tutti gli stati'}
                  {st === 'da-studiare' && '🟡 Da studiare'}
                  {st === 'in-corso' && '🔵 In corso'}
                  {st === 'completata' && '🟢 Studiata'}
                </button>
              ))}
            </div>

            <div className="sidebar-section-heading">
              <p className="sidebar-label">MATERIE</p>
              <button
                type="button"
                className="sidebar-manage-courses"
                onClick={onOpenCourseManagement}
                title="Gestione Corsi, CFU e Orari"
              >
                Gestisci corsi
              </button>
            </div>
            <button
              className={`course-button ${selectedCourse === 'tutti' ? 'is-active' : ''}`}
              onClick={() => {
                setSelectedCourse('tutti')
                if (mainView !== 'archive') setMainView('archive')
              }}
            >
              <span>Tutte le lezioni</span>
              <span className="course-count-badge">{totalLecturesCount}</span>
            </button>

            <nav aria-label="Corsi" className="course-tree">
              {renderFolder('active', 'Corsi attivi',
                Object.keys(courseTree.active).length === 0 ?
                  <p className="empty-courses">Nessun corso attivo.</p> :
                  Object.entries(courseTree.active)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([folder, folderCourses]) => folder ?
                      renderFolder(`active:${folder}`, folder,
                        folderCourses.map(course => renderCourse(course, folder))) :
                      folderCourses.map(course => renderCourse(course)))
              )}
              {renderFolder('archived', 'Corsi archiviati', courseTree.archived.length === 0 ?
                <p className="empty-courses">Nessun corso archiviato.</p> :
                courseTree.archived.map(course => renderCourse(course))
              )}

            </nav>
            <div className="sidebar-collections-access">{onOpenCollections && <CollectionNavigation onOpen={onOpenCollections} selected={selectedCollectionId} active={mainView === 'collections'} />}</div>
          </div>
        </>
      )}

      {/* Collapsed sidebar: show icon-only nav grouped by activity */}
      {isCollapsed && (
        <div className="sidebar-collapsed-nav">
          <button
            className={`sidebar-icon-btn ${mainView === 'archive' ? 'is-active' : ''}`}
            onClick={() => setMainView('archive')}
            title="Archivio"
            aria-label="Archivio"
          >
            📚
          </button>
          <button type="button" className="sidebar-icon-btn" aria-label="Cerca lezioni" title="Cerca lezioni (Ctrl+K)" onClick={() => { setMainView('archive'); onSearch?.() }}>⌕</button>
          {onOpenExternalStudy && <button type="button" className="sidebar-icon-btn" onClick={onOpenExternalStudy} aria-label="Studio su tablet / libro" title="Studio su tablet / libro">◷</button>}
          {onOpenRepetitions && <button type="button" className="sidebar-icon-btn" onClick={onOpenRepetitions} aria-label="Apri Ripasso" title="Ripasso orale">↻</button>}
          <HomePause compact />
          <MusicButton compact />
          <span className="sidebar-collapsed-divider" aria-hidden="true" />
          {onOpenSessione && <button type="button" className="sidebar-icon-btn session-sidebar-button" onClick={onOpenSessione} aria-pressed={Boolean(sessioneOpen)}
            title="Sessione (Ctrl+Alt+S)" aria-label="Apri Sessione">▦</button>}
          <button
            className={`sidebar-icon-btn ${mainView === 'dashboard' ? 'is-active' : ''}`}
            onClick={() => {
              setMainView('dashboard')
              onRefreshStats()
            }}
            title="Statistiche"
            aria-label="Statistiche"
          >
            📊
          </button>
          {onOpenCourseChat && <button type="button" className="sidebar-icon-btn" onClick={onOpenCourseChat} aria-label="Consulta il corso" title="Consulta il corso (RAG)">💬</button>}
          {onOpenQuickCapture && (
            <button
              className="sidebar-icon-btn"
              onClick={onOpenQuickCapture}
              title="Memo (Ctrl+M o Ctrl+P)"
              aria-label="Memo"
            >
              📌
            </button>
          )}
          {onOpenCollections && <button className={`sidebar-icon-btn ${mainView === 'collections' ? 'is-active' : ''}`} onClick={() => onOpenCollections()} title="Raccolte" aria-label="Raccolte">📁</button>}
          <span className="sidebar-collapsed-divider" aria-hidden="true" />
          {onOpenUsbRecorder && <button type="button" className="sidebar-icon-btn" onClick={onOpenUsbRecorder} aria-label="Apri registratore USB" title="Registratore USB">🎙️</button>}
          {onOpenLogViewer && (
            <button
              className="sidebar-icon-btn"
              onClick={onOpenLogViewer}
              title="Log di Sistema (Ctrl+Shift+L)"
              aria-label="Log di Sistema"
            >
              📋
            </button>
          )}
          <button
            className="sidebar-icon-btn"
            onClick={onOpenSettings}
            title="Impostazioni"
            aria-label="Impostazioni"
            style={{ position: 'relative' }}
          >
            ⚙️
            {!hasConfiguredKey && (
              <span className="settings-warning-dot" style={{ top: 2, right: 2 }} title="Nessuna chiave API configurata">
                •
              </span>
            )}
          </button>
          <button
            className="sidebar-icon-btn"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Modalità giorno' : 'Modalità notte'}
            aria-label={theme === 'dark' ? 'Modalità giorno' : 'Modalità notte'}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
      )}
      {courseMenu && !isCollapsed && createPortal(
        <div className="course-context-menu" ref={menuRef} role="menu"
          aria-label={`Azioni corso ${formatCourseDisplayName(courseMenu.course, courseDefinitions)}`}
          style={{ left: courseMenu.x, top: courseMenu.y }}>
          <p className="course-context-title">{formatCourseDisplayName(courseMenu.course, courseDefinitions)}</p>
          <button role="menuitem" disabled={isSavingCourseArchive} onClick={() => {
            onCourseArchive?.(courseMenu.course, !archivedCourses.has(courseMenu.course))
            setCourseMenu(null)
          }}>
            {archivedCourses.has(courseMenu.course) ? 'Ripristina corso' : 'Archivia corso'}
          </button>
        </div>, document.body
      )}
    </aside>
  )
}

