import { BrowserWindow, dialog } from 'electron'
import { randomUUID } from 'node:crypto'
import { writeFile, rename, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import type { Lecture } from '../../shared/archive'
import { lectureTitle } from '../../shared/lectureTitles'
import {
  pdfExportFileName,
  validatePdfExportRequest,
  type PdfExportDocument,
  type PdfExportProgress,
  type PdfExportResult
} from '../../shared/pdfExport'
import { extractAndStripExamNotes } from '../../shared/pdfExamNotes'

interface NotesSource {
  listLectures: () => Promise<Lecture[]>
  readMarkdown: (id: string) => Promise<string | null>
  readMarkdownEn: (id: string) => Promise<string | null>
  consolidateExamNotes?: (
    entries: Array<{ title: string; date: string; notes: string[] }>,
    language: 'it' | 'en'
  ) => Promise<string>
}

class PdfSelectionError extends Error {}

export async function preparePdfExport(
  source: NotesSource,
  value: unknown,
  onProgress?: (progress: PdfExportProgress) => void
): Promise<PdfExportDocument> {
  const request = validatePdfExportRequest(value)
  const all = await source.listLectures()
  if (
    (request.kind === 'course' || request.kind === 'selection') &&
    request.lectureIds?.some(
      (id) =>
        !all.some(
          (lecture) =>
            lecture.id === id &&
            (request.kind === 'selection' || (lecture.courseCode ?? 'Senza corso') === request.courseCode)
        )
    )
  )
    throw new PdfSelectionError(
      'La selezione contiene lezioni non più disponibili in questo corso. Riapri Esporta.'
    )
  const lectures = all
    .filter((lecture) =>
      request.kind === 'lecture'
        ? lecture.id === request.lectureId
        : request.kind === 'selection' ? request.lectureIds.includes(lecture.id)
        : (lecture.courseCode ?? 'Senza corso') === request.courseCode &&
          (request.lectureIds
            ? request.lectureIds.includes(lecture.id)
            : request.includeLaboratory === true || !lecture.isLaboratory)
    )
    .sort(
      (a, b) =>
        (a.recordedAt ?? a.importedAt).localeCompare(
          b.recordedAt ?? b.importedAt
        ) || a.id.localeCompare(b.id)
    )
  if (!lectures.length)
    throw new PdfSelectionError('Nessuna lezione disponibile per questo PDF.')
  const examNotesMode = request.examNotesMode ?? 'include'
  const entries = []
  const collectedExamNotes: Array<{ title: string; date: string; notes: string[] }> = []
  for (let index = 0; index < lectures.length; index++) {
    const lecture = lectures[index]
    const current = index + 1
    const total = lectures.length
    onProgress?.({
      phase: 'preparing',
      message:
        total === 1
          ? 'Lettura dispensa…'
          : `Lettura dispense (${current}/${total})…`,
      percent: Math.round(5 + (current / total) * 25),
      current,
      total
    })
    // A missing file is reported in the document; IO errors abort rather than silently omit notes.
    const rawMarkdown =
      request.language === 'en'
        ? await source.readMarkdownEn(lecture.id)
        : await source.readMarkdown(lecture.id)
    const title =
      lectureTitle(lecture, request.language, rawMarkdown) ||
      lecture.courseCode ||
      'Lezione'
    const date = lecture.recordedAt ?? lecture.importedAt
    let markdown = rawMarkdown?.trim() ? rawMarkdown : null
    if (markdown && examNotesMode !== 'include') {
      const extracted = extractAndStripExamNotes(markdown)
      if (extracted.examNotes.length) {
        collectedExamNotes.push({
          title,
          date: new Date(date).toLocaleDateString(request.language === 'en' ? 'en-GB' : 'it-IT'),
          notes: extracted.examNotes
        })
      }
      markdown = extracted.cleanedMarkdown.trim() ? extracted.cleanedMarkdown : null
    }
    entries.push({
      id: lecture.id,
      title,
      date,
      markdown
    })
  }
  if (!entries.some((entry) => entry.markdown))
    throw new PdfSelectionError(
      'Nessuna dispensa disponibile nella lingua scelta.'
    )
  let consolidatedExamNotes: string | undefined
  if (examNotesMode === 'summarize' && collectedExamNotes.length > 0) {
    if (!source.consolidateExamNotes) {
      throw new Error('Accorpamento delle note per l’esame non disponibile.')
    }
    onProgress?.({
      phase: 'consolidating',
      message: 'Accorpamento note esame con Gemini…',
      percent: 36
    })
    consolidatedExamNotes = await source.consolidateExamNotes(
      collectedExamNotes,
      request.language
    )
  }
  return {
    title: request.kind === 'course' ? request.courseCode : request.kind === 'selection' ? 'Lezioni selezionate' : entries[0].title,
    language: request.language,
    lectures: entries,
    ...(consolidatedExamNotes ? { consolidatedExamNotes } : {})
  }
}

/** Data is sent only to our hidden renderer; no HTML or output paths are accepted over IPC. */
export class PdfExportService {
  private active: {
    window: BrowserWindow
    token: string
    document: PdfExportDocument
    ready: (failed: boolean) => void
  } | null = null
  private busy = false

  constructor(
    private source: NotesSource,
    private rendererFile: string,
    private preloadFile: string,
    private devUrl?: string
  ) {}

  private assertSender(event: Electron.IpcMainInvokeEvent, token: unknown) {
    const active = this.active
    if (
      !active ||
      token !== active.token ||
      event.sender !== active.window.webContents ||
      event.senderFrame !== event.sender.mainFrame
    )
      throw new Error('Esportazione PDF non autorizzata.')
    return active
  }
  getDocument(
    event: Electron.IpcMainInvokeEvent,
    token: unknown
  ): PdfExportDocument {
    return this.assertSender(event, token).document
  }
  ready(
    event: Electron.IpcMainInvokeEvent,
    token: unknown,
    failed: unknown
  ): void {
    this.assertSender(event, token).ready(failed !== false)
  }

  async export(
    value: unknown,
    parent: BrowserWindow,
    onProgress?: (progress: PdfExportProgress) => void
  ): Promise<PdfExportResult> {
    if (this.busy) throw new Error('Una esportazione PDF è già in corso.')
    this.busy = true
    let window: BrowserWindow | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const document = await preparePdfExport(this.source, value, onProgress)
      const missingCount = document.lectures.filter(
        (lecture) => !lecture.markdown
      ).length
      onProgress?.({
        phase: 'selecting',
        message: 'Scelta file di destinazione…',
        percent: 42
      })
      const selection = await dialog.showSaveDialog(parent, {
        title: 'Salva PDF con nome',
        defaultPath: pdfExportFileName(
          validatePdfExportRequest(value),
          document
        ),
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      })
      if (selection.canceled || !selection.filePath)
        return { canceled: true, missingCount }
      onProgress?.({
        phase: 'rendering',
        message:
          document.lectures.length > 1
            ? `Impaginazione di ${document.lectures.length} lezioni, formule e schemi…`
            : 'Impaginazione dispensa, formule e schemi…',
        percent: 58,
        total: document.lectures.length
      })
      window = new BrowserWindow({
        show: false,
        width: 794,
        height: 1123,
        webPreferences: {
          partition: 'pdf-export',
          preload: this.preloadFile,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false,
          backgroundThrottling: false
        }
      })
      window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      // Documents must remain local, including Markdown images and links.
      window.webContents.session.webRequest.onBeforeRequest(
        { urls: ['http://*/*', 'https://*/*'] },
        (details, callback) => {
          const localDev =
            this.devUrl &&
            new URL(details.url).origin === new URL(this.devUrl).origin
          callback({ cancel: !localDev })
        }
      )
      const token = randomUUID()
      const rendered = new Promise<void>((resolve, reject) => {
        this.active = {
          window: window!,
          token,
          document,
          ready: (failed) =>
            failed
              ? reject(new Error('Impossibile preparare il PDF.'))
              : resolve()
        }
        timer = setTimeout(
          () =>
            reject(
              new PdfSelectionError(
                'La preparazione del PDF ha superato il tempo disponibile.'
              )
            ),
          Math.min(900_000, 120_000 + (document.lectures.length - 1) * 25_000)
        )
        window!.webContents.once('render-process-gone', () =>
          reject(new PdfSelectionError('Memoria o risorse insufficienti per il PDF. Prova a esportare meno lezioni per volta.'))
        )
        window!.once('closed', () =>
          reject(new Error('Esportazione PDF interrotta.'))
        )
      })
      // Attach a rejection handler before loading, which can itself fail.
      void rendered.catch(() => {})
      if (this.devUrl) {
        const url = new URL(this.devUrl)
        url.searchParams.set('pdfExport', token)
        await window.loadURL(url.href)
      } else
        await window.loadFile(this.rendererFile, {
          query: { pdfExport: token }
        })
      await rendered
      clearTimeout(timer)
      onProgress?.({
        phase: 'printing',
        message: 'Generazione pagine PDF…',
        percent: 82
      })
      const pdf = await window.webContents.printToPDF({
        pageSize: 'A4',
        printBackground: true,
        margins: { top: 0.6, bottom: 0.6, left: 0.55, right: 0.55 },
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate:
          '<div style="font-size:9px;text-align:center;width:100%;color:#555"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'
      })
      onProgress?.({
        phase: 'saving',
        message: 'Salvataggio del file PDF…',
        percent: 95
      })
      const temporary = join(selection.filePath + `.${randomUUID()}.tmp`)
      try {
        await writeFile(temporary, pdf, { flag: 'wx' })
        await rename(temporary, selection.filePath)
      } finally {
        await unlink(temporary).catch(() => {})
      }
      onProgress?.({
        phase: 'done',
        message: 'PDF salvato.',
        percent: 100
      })
      return { canceled: false, missingCount }
    } catch (error) {
      if (error instanceof PdfSelectionError) throw error
      // Omit private filesystem causes from errors crossing IPC.
      // eslint-disable-next-line preserve-caught-error
      throw new Error(
        'Esportazione PDF non riuscita. Verifica la dispensa, la cartella di destinazione e riprova.'
      )
    } finally {
      clearTimeout(timer)
      this.active = null
      if (window && !window.isDestroyed()) window.destroy()
      this.busy = false
    }
  }
}
