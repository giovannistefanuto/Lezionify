import React, { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { PdfExportRequest } from '../../shared/pdfExport'
import { MENU_NAVIGATION } from '../utils/menuNavigation'

interface FocusSecondaryMenuProps {
  exportRequest?: PdfExportRequest
  actions?: { label: string; onClick: () => void; disabled?: boolean }[]
  canRegenerateSection: boolean
  regenerateSectionTitle: string
  onRegenerateSection: () => void
  canRepairMath: boolean
  mathBusy: boolean
  onRepairMath: () => void
  needsEngUpdate?: boolean
  canUpdateEng?: boolean
  onUpdateEng?: () => void
}

export const FocusSecondaryMenu: React.FC<FocusSecondaryMenuProps> = ({
  exportRequest,
  actions = [],
  canRegenerateSection,
  regenerateSectionTitle,
  onRegenerateSection,
  canRepairMath,
  mathBusy,
  onRepairMath,
  needsEngUpdate = false,
  canUpdateEng = false,
  onUpdateEng
}) => {
  const [open, setOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportStatus, setExportStatus] = useState<string>('')
  const [exportError, setExportError] = useState<string>('')
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  const closeMenu = (restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) {
      queueMicrotask(() => triggerRef.current?.focus())
    }
  }

  useEffect(() => {
    if (!open) return
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect()
      if (!rect) return
      const width = 248
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8))
      const height = menuRef.current?.getBoundingClientRect().height || 220
      const top = Math.min(rect.bottom + 6, window.innerHeight - height - 8)
      setPos({ top: Math.max(8, top), left })
    }
    updatePosition()

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        closeMenu(true)
        return
      }
      const items = Array.from(
        menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []
      )
      if (!items.length) return
      const index = items.indexOf(document.activeElement as HTMLButtonElement)
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        items[(index + 1 + items.length) % items.length].focus()
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        items[(index - 1 + items.length) % items.length].focus()
      } else if (event.key === 'Home') {
        event.preventDefault()
        items[0].focus()
      } else if (event.key === 'End') {
        event.preventDefault()
        items[items.length - 1].focus()
      } else if (event.key === 'Tab') {
        setOpen(false)
      }
    }
    const onNavigate = () => setOpen(false)

    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('resize', updatePosition)
    window.addEventListener(MENU_NAVIGATION, onNavigate)
    queueMicrotask(() => {
      menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus()
    })

    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener(MENU_NAVIGATION, onNavigate)
    }
  }, [open])

  const handleExportPdf = async () => {
    if (!exportRequest || exporting || !window.archive?.exportNotesPdf) return
    setOpen(false)
    setExporting(true)
    setExportError('')
    setExportStatus('Esportazione PDF…')
    try {
      const result = await window.archive.exportNotesPdf(exportRequest)
      if (result.canceled) {
        setExportStatus('')
      } else {
        setExportStatus('PDF esportato.')
      }
    } catch (err) {
      setExportStatus('')
      setExportError(err instanceof Error && err.message ? err.message : 'Esportazione PDF non riuscita.')
    } finally {
      setExporting(false)
    }
  }

  const hasIndicator = mathBusy || exporting || needsEngUpdate || Boolean(exportError)

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="secondary-button small focus-overflow-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title="Esportazione, rigenerazione sezione e riparazione formule"
        onClick={() => setOpen((prev) => !prev)}
      >
        Altro ▾
        {hasIndicator && <span className="focus-overflow-dot" aria-hidden="true" />}
      </button>
      {exportStatus && <small className="focus-menu-feedback" role="status">{exportStatus}</small>}
      {exportError && <small className="focus-menu-feedback is-error" role="alert">{exportError}</small>}
      {open && createPortal(
        <div
          id={menuId}
          ref={menuRef}
          className="focus-overflow-menu"
          role="menu"
          aria-label="Altre azioni della dispensa"
          style={{ top: pos.top, left: pos.left }}
        >
          {actions.map(action => <button key={action.label} role="menuitem" disabled={action.disabled} onClick={() => { setOpen(false); action.onClick() }}>{action.label}</button>)}
          {exportRequest && (
            <button
              type="button"
              role="menuitem"
              disabled={exporting || !window.archive?.exportNotesPdf}
              onClick={() => void handleExportPdf()}
            >
              {exporting ? 'Esportazione PDF…' : 'Esporta PDF'}
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            disabled={!canRegenerateSection}
            title={regenerateSectionTitle}
            onClick={() => {
              setOpen(false)
              onRegenerateSection()
            }}
          >
            Rigenera sezione…
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!canRepairMath || mathBusy}
            onClick={() => {
              setOpen(false)
              onRepairMath()
            }}
          >
            {mathBusy ? 'Correzione formule in corso…' : 'Correggi formule con Gemini'}
          </button>
          {needsEngUpdate && onUpdateEng && (
            <button
              type="button"
              role="menuitem"
              disabled={!canUpdateEng}
              onClick={() => {
                setOpen(false)
                onUpdateEng()
              }}
            >
              Completa / aggiorna ENG con Gemini
            </button>
          )}
        </div>,
        document.fullscreenElement ?? document.body
      )}
    </>
  )
}
