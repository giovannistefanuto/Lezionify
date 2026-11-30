import { useRef, useState } from 'react'
import type { PdfExportRequest } from '../../shared/pdfExport'
import { PdfExportDialog } from './PdfExportDialog'
export function PdfExportButton({
  request
}: {
  request: PdfExportRequest
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const button = useRef<HTMLButtonElement>(null)
  return (
    <span className="pdf-export-action">
      <button
        ref={button}
        className="secondary-button small"
        title="Esporta dispense in PDF"
        disabled={busy}
        onClick={async () => {
          if (request.kind !== 'lecture') { setOpen(true); return }
          setBusy(true); setMessage('')
          try { const result = await window.archive.exportNotesPdf(request); setMessage(result.canceled ? 'Salvataggio annullato.' : 'PDF salvato.') }
          catch { setMessage('Esportazione non riuscita. Riprova.') }
          finally { setBusy(false) }
        }}
      >
        {busy ? 'Esportazione…' : 'Esporta'}
      </button>
      {message && <span role="status">{message}</span>}
      {open && (
        <PdfExportDialog
          initialLanguage={request.language}
          initialCourse={request.kind === 'course' ? request.courseCode : undefined}
          onClose={() => {
            setOpen(false)
            button.current?.focus()
          }}
        />
      )}
    </span>
  )
}
