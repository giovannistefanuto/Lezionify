import { MemoImages } from './memoImages'
import { brokenFormulas, repairMathDocument } from './ai/mathRepair'
import { ExternalStudyTimer } from './externalStudy'
import { prepareTranslation } from './ai/translationIntegrity'
import { buildQnaPrompt, type QnaRequest } from '../../shared/qnaPrompt'
import { pruneConcludedReminders } from '../../shared/reminders'
import type { AudioImportSelection, AudioImportMetadata } from '../../shared/audioImport'
import { KeyUsageStore } from './ai/keyUsage'
import { StudyHistory } from './studyHistory'
import { CollectionsService } from './collections/service'
import { collectionAdapters } from './collections/adapters'
import { contentFingerprint } from '../../shared/contentFingerprint'
import { splitStudyInterval, studyCredit, type StudyBatch, type StudyPredictionRequest, type StudyDayFilter } from '../../shared/studyHistory'
import { repetitionRecordingCredits } from '../../shared/repetitionStudy'
import { relatedQnaContext } from '../../shared/qnaContext'
import { SectionRevisionService } from './sectionRevision'
import { RepetitionService } from './repetition'
import { effectiveStudySeconds, studyTimeRemovalTargets, removeStudySeconds } from '../../shared/studyCorrections'
import { ragHash, splitCourseSource, type IndexedCourseSource } from './courseRagIndex'
import { calculateScheduleOverlap } from './courseSchedule'
export { calculateScheduleOverlap, parseTimeToMinutes } from './courseSchedule'
import { applyLaboratorySchedule, datedLaboratorySlots } from './laboratorySchedule'
import { pipelineFailureFromError } from './ai/pipelineFailure'
import { randomUUID } from 'node:crypto'
import { copyFile, readdir, rename, stat, unlink } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import * as path from 'node:path'
import { app, dialog, shell, nativeImage } from 'electron'
import { QnaImageStore } from './qnaImages'
import type {
  AppLogEntry,
  AppSettings,
  PublishResult,
  PublishingStatus,
  ArchivePipelineStartResult,
  ArchivePipelineStatus,
  BatchGenerationSummary,
  BatchTranslationSummary,
  CourseDefinition,
  CourseScheduleMatch,
  CourseStats,
  CourseStudyBreakdown,
  DailyStudySummary,
  StudyStatsSnapshot,
  GenerateStudySetResult,
  GenerationProgress,
  GenerationResult,
  ImportSummary,
  VideoImportDestination,
  VideoImportProgress,
  VideoImportSelection,
  VideoImportReady,
  Lecture,
  LectureStudySet,
  LectureHighlight,
  LogLevel,
  QnaThread,
  QnaStatusUpdate,
  Reminder,
  ScratchpadData,
  SkippedImport,
  StudyAnalytics,
  StudySession,
  TestApiKeyResult,
  TranscribeAudioResult,
  UsbRecorderInfo,
  UsbRecorderAudioFile,
  UsbImportItemSelection,
  UsbImportResult,
  UsbDeleteFilesResult
} from '../../shared/archive'
import { getLectureDurationSeconds } from '../../shared/archive'
import { countLectureWords } from '../../shared/lectureLength'
import { extractLectureTitle, replaceLectureTitle, validateLectureTitles } from '../../shared/lectureTitles'
import { getQnaModelFallbackChain, qnaThinkingLabel } from '../../shared/qnaModelPolicy'
import { studyRecords } from '../../shared/studyRecords'
import { notesProgressMessage } from './ai/progressDiagnostics'
import {
  formatLocalCalendarDateTime,
  toLocalDateTimeInput,
  formatLocalCalendarDate,
  parseLocalCalendarDate
} from '../../shared/calendarDate'
import { GeminiService } from './gemini'
import { AiJobStore } from './ai/aiJobStore'
import { ArchivePipeline } from './ai/archivePipeline'
import {
  GeminiRequestManager,
  type KeyConfig,
  type RequestAttemptInfo
} from './ai/geminiRequestManager'
import { AsyncMutex } from './asyncMutex'
import { SettingsService } from './settings'
import { PublishService } from './publishing/publishService'
import { AutomaticPublisher } from './publishing/automaticPublisher'
import {
  AUDIO_EXTENSION,
  FILE_NAME_PATTERN,
  fileChecksum,
  parseFileName,
  type ParsedFileName
} from './fileNameParser'
import { FileStorageService } from './fileStorage'
import { LibraryRepository, type LibraryFile } from './libraryRepository'
import { SearchIndexService } from './searchIndex'
import { logger } from './logger'
import { readMp3Duration } from './mp3Duration'
import { probeAudioFile, transcodeToPlayableMp3 } from './audioProbe'
import {
  AUDIO_DIALOG_EXTENSIONS,
  audioMimeTypeForPlayback,
  isAudioCandidateFile,
  isKnownAudioExtension
} from '../../shared/audioFormats'
import { VideoImporter, VIDEO_EXTENSIONS } from './videoImporter'
import { findUsbRecorderDrive } from './usbDetector'
import {
  errorMessage,
  errorStack,
  isRecord,
  validateCourse,
  validateHighlights,
  validateLectureUpdate,
  validateQnaThread,
  validateQnaThreads,
  validateReminders,
  validateScratchpad,
  validateStudySession
} from './archiveValidation'

// Re-export parser types & utilities for backwards compatibility
export {
  AUDIO_EXTENSION,
  FILE_NAME_PATTERN,
  fileChecksum,
  parseFileName,
  type ParsedFileName,
  type LibraryFile
}

export function extractMarkdownTitle(markdown: string): string | null {
  return extractLectureTitle(markdown)
}

export function isRetryableApiError(errorText: string): boolean {
  const text = (errorText || '').toLowerCase()
  return (
    text.includes('429') ||
    text.includes('resource_exhausted') ||
    text.includes('quota') ||
    text.includes('rate limit') ||
    text.includes('500') ||
    text.includes('502') ||
    text.includes('503') ||
    text.includes('504') ||
    text.includes('unavailable') ||
    text.includes('overloaded') ||
    text.includes('high demand') ||
    text.includes('fetch failed')
  )
}

export class ArchiveService {
  readonly collections: CollectionsService
  private audioImportSession: { token: string; paths: Map<string, string> } | null = null
  private updating = false
  private clearingQueue = false
  private aiControllers = new Set<AbortController>()
  private qnaControllers = new Set<AbortController>()
  private autoQueueEpoch = 0
  setUpdating(value: boolean) { this.updating = value; this.requestManager.setSuspended(value) }
  isBusyForUpdate() {
    return Boolean(this.collections.isBusy() || this.archivePipeline.isProcessing() || this.autoPipelineLaunch || this.repetition.isBusy() || this.publishService.isBusy())
  }
  readonly sectionRevisions: SectionRevisionService
  public readonly repetition: RepetitionService
  private readonly wordCountCache = new Map<string, { signature: string; words: number }>()
  private readonly rootDirectory: string
  readonly memoImages: MemoImages
  readonly qnaImages: QnaImageStore
  private readonly storage: FileStorageService
  readonly studyHistory: StudyHistory
  private readonly videoImporter: VideoImporter
  private readonly repository: LibraryRepository
  private readonly settingsService: SettingsService
  private readonly publishService: PublishService
  private readonly automaticPublisher: AutomaticPublisher
  private automaticPublishingStarted = false
  public readonly jobStore: AiJobStore
  public readonly requestManager: GeminiRequestManager
  private readonly geminiService: GeminiService
  private readonly searchIndex: SearchIndexService
  private readonly courseLogisticsMutexes = new Map<string, AsyncMutex>()
  private progressCallback?: (progress: GenerationProgress) => void
  private pipelineStatusCallback?: (status: ArchivePipelineStatus) => void
  private readonly archivePipeline: ArchivePipeline
  private autoPipelineLaunch: Promise<void> | null = null
  private restoringPipeline = false
  private readonly enableAutoProcessOnImport: boolean
  private mathRepairBusy = new Set<string>()
  private mathRepairQueue: Promise<void> = Promise.resolve()
  private analyticsCache: { value: StudyAnalytics; day: string; version: number } | null = null
  private statsMutationVersion = 0
  private analyticsRefreshTimer: NodeJS.Timeout | null = null
  private analyticsRefreshInFlight: Promise<StudyAnalytics> | null = null
  private analyticsRefreshVersion = -1
  private statsListeners = new Set<(snapshot: StudyStatsSnapshot) => void>()
  private destroyed = false
  readonly externalStudy: ExternalStudyTimer
  readonly examSessions: SessionStore

  constructor(
    customRootDirectory?: string,
    customGeminiService?: GeminiService,
    enableAutoProcessOnImport?: boolean,
    customRequestManager?: GeminiRequestManager,
    customJobStore?: AiJobStore
  ) {
    this.rootDirectory =
      customRootDirectory ??
      (app && typeof app.getPath === 'function'
        ? path.join(app.getPath('userData'), 'library')
        : path.join(process.cwd(), '.library-data'))
    this.storage = new FileStorageService(this.rootDirectory)
    this.examSessions = new SessionStore(path.join(this.rootDirectory, 'sessione.json'))
    this.sectionRevisions = new SectionRevisionService(path.join(this.rootDirectory, 'section_revisions'), {
      read: id => this.readMarkdown(id),
      transcript: id => this.readTranscript(id),
      generate: async (id, title, transcript, before, instructions) => {
        if (this.archivePipeline.isProcessing()) throw new Error('Attendi il termine della pipeline prima di rigenerare una sezione.')
        const settings = await this.getSettings()
        const lecture = (await this.repository.readLibrary()).lectures.find(item => item.id === id)
        const keys = await this.getManagedKeys()
        if (!keys.length) throw new Error('Configura una chiave Gemini prima di rigenerare.')
        logger.info('section-revision', 'Rigenerazione esplicita di una sezione con trascrizione completa.', JSON.stringify({ lectureId: id, sourceBytes: Buffer.byteLength(transcript), sectionBytes: Buffer.byteLength(before) }))
        return this.geminiService.generateSectionNotes({ keys: settings.autoRotateOnQuota ? keys : keys.slice(0, 1), model: settings.model,
          sectionTitle: title, sectionTranscript: transcript, sectionIndex: 0, totalSections: 1, courseCode: lecture?.courseCode ?? null,
          revision: { before, instructions } })
      },
      commit: async (id, expected, content) => {
        if (this.archivePipeline.isProcessing()) throw new Error('Attendi il termine della pipeline prima di applicare la sezione.')
        await this.saveMarkdown(id, content, { expected, preserveEnglish: true })
      }
    })
    this.memoImages = new MemoImages(this.rootDirectory)
    this.qnaImages = new QnaImageStore(this.rootDirectory, bytes => nativeImage.createFromBuffer(bytes).getSize())
    this.videoImporter = new VideoImporter(this.rootDirectory)
    this.repository = new LibraryRepository(this.rootDirectory)
    this.externalStudy = new ExternalStudyTimer(path.join(this.rootDirectory, 'external-study.json'), async (updates, removed = []) => {
      if (!updates.length && !removed.length) return
      await this.repository.runExclusive(async () => {
        const deleted = new Set(removed)
        const sessions = (await this.storage.readStudySessions()).filter(session => !deleted.has(session.id))
        for (const update of updates) {
          const index = sessions.findIndex(s => s.id === update.id)
          if (index < 0) sessions.push(update)
          else sessions[index] = { ...update, corrections: sessions[index].corrections }
        }
        await this.storage.writeStudySessions(sessions)
      })
    })
    this.studyHistory = new StudyHistory(this.rootDirectory, {
      readSessions: () => this.storage.readStudySessions(), writeSessions: sessions => this.storage.writeStudySessions(sessions),
      completionOperation: async id => (await this.repository.readLibrary()).lectures.find(l => l.id === id)?.studyCompletionOperationId
    })
    this.settingsService = new SettingsService(this.rootDirectory)
    this.storage.writeStudySessions = async (...args) => {
      const result = await FileStorageService.prototype.writeStudySessions.apply(this.storage, args)
      this.scheduleStatsRefresh()
      return result
    }
    this.repository.writeLibrary = async (...args) => {
      const result = await LibraryRepository.prototype.writeLibrary.apply(this.repository, args)
      this.scheduleStatsRefresh()
      return result
    }
    this.settingsService.saveSettings = async (...args) => {
      const result = await SettingsService.prototype.saveSettings.apply(this.settingsService, args)
      this.scheduleStatsRefresh()
      return result
    }
    this.settingsService.setCourseArchived = async (...args) => {
      const result = await SettingsService.prototype.setCourseArchived.apply(this.settingsService, args)
      this.scheduleStatsRefresh()
      return result
    }
    this.publishService = new PublishService(this.rootDirectory, {
      listLectures: () => this.listLectures(),
      getCourses: async () => (await this.settingsService.getSettings()).courses ?? {},
      getLegacyCourseCodes: async () => (await this.settingsService.getSettings()).legacyPublishingCourseCodes ?? [],
      getSettings: async () => (await this.settingsService.getSettings()).publishing,
      storage: this.storage
    })
    this.automaticPublisher = new AutomaticPublisher({
      enabled: async () => (await this.settingsService.getSettings()).publishing?.enabled === true,
      busy: () => this.updating || this.archivePipeline.isProcessing(),
      publish: () => this.publishLectures()
    })
    this.jobStore = customJobStore ?? new AiJobStore(this.rootDirectory)
    this.requestManager = customRequestManager ?? new GeminiRequestManager()
    this.requestManager.setKeyUsageStore(new KeyUsageStore(path.join(this.rootDirectory, 'key-usage.json')))
    this.requestManager.enableQnaFocus()
    this.geminiService =
      customGeminiService ??
      new GeminiService({
        requestManager: this.requestManager,
        jobStore: this.jobStore
      })
    this.searchIndex = new SearchIndexService()
    this.repetition = new RepetitionService(path.join(this.rootDirectory, 'RIPETERE'), {
      recordStudy: (id, createdAt, seconds, recorded) => this.recordRepetitionStudy(id, createdAt, seconds, recorded),
      scan: () => this.detectUsbRecorder(),
      reply: async (reference, assessment, messages, signal) => this.geminiService.replyRepetition({ keys: await this.getManagedKeys(), model: (await this.settingsService.getSettings()).model, reference, assessment, messages, signal }),
      transcribe: async (audioFilePath, lectureId, signal, onProgress) => this.geminiService.transcribeAudioFile({
        keys: await this.getManagedKeys(), audioFilePath, lectureId, language: 'auto', context: 'repetition', signal, onProgress
      }),
      evaluate: async (reference, transcript, previous, final, id, signal) => this.geminiService.evaluateRepetition({
        keys: await this.getManagedKeys(), model: (await this.settingsService.getSettings()).model,
        reference, transcript, previous, final, id, signal
      })
    })
    this.archivePipeline = new ArchivePipeline(this.jobStore, {
      canProcessImports: async () => (await this.settingsService.getSettings()).autoProcessOnImport !== false,
      listLectures: () => this.listLectures(),
      hasConfiguredKey: async () => (await this.getManagedKeys()).length > 0,
      transcribe: (lectureId, jobId, signal) => this.transcribeAudio(lectureId, jobId, signal),
      generateNotes: (lectureId, jobId, signal) =>
        this.generateLectureNotes(lectureId, jobId, signal, { skipCourseLogistics: true }),
      syncLogistics: (lectureId, jobId, signal) =>
        this.syncCourseLogistics(lectureId, jobId, signal),
      translate: (lectureId, jobId, signal) =>
        this.translateLectureNotes(lectureId, jobId, signal)
    })
    this.archivePipeline.setStatusCallback(status => {
      this.pipelineStatusCallback?.(status)
      if (!this.restoringPipeline && (status.status === 'completed' || status.status === 'completed_with_errors')) {
        void this.archivePipeline.waitForCompletion()
          .then(() => this.autoPublishLectures(false))
          .catch(() => logger.warn('publishing', 'Pubblicazione automatica non completata.'))
      }
    })
    this.enableAutoProcessOnImport =
      enableAutoProcessOnImport ??
      (process.env.NODE_ENV !== 'test' && !process.env.VITEST)
    this.collections = new CollectionsService(this.rootDirectory, collectionAdapters({
      settings: () => this.getSettings(), keys: () => this.getManagedKeys(), gemini: this.geminiService, manager: this.requestManager
    }))
  }

  private getCourseLogisticsMutex(courseCode: string): AsyncMutex {
    let mutex = this.courseLogisticsMutexes.get(courseCode)
    if (!mutex) {
      mutex = new AsyncMutex()
      this.courseLogisticsMutexes.set(courseCode, mutex)
    }
    return mutex
  }

  async getManagedKeys(): Promise<KeyConfig[]> {
    const settings = await this.settingsService.getSettings()
    const result: KeyConfig[] = []
    if (settings.apiKeys && settings.apiKeys.length > 0) {
      const startIdx =
        settings.activeKeyIndex >= 0 &&
        settings.activeKeyIndex < settings.apiKeys.length
          ? settings.activeKeyIndex
          : 0
      for (let i = 0; i < settings.apiKeys.length; i++) {
        const idx = (startIdx + i) % settings.apiKeys.length
        const rawKey = settings.apiKeys[idx]
        if (rawKey && rawKey.trim()) {
          const quotaGroup = settings.apiKeyQuotaGroups?.[idx]?.trim() || 'default-project'
          result.push({
            key: rawKey.trim(),
            id: `key-${idx}`,
            quotaGroup,
            quotaGroupKnown: quotaGroup !== 'default-project'
          })
        }
      }
    } else if (settings.apiKey && settings.apiKey.trim()) {
      result.push({
        key: settings.apiKey.trim(),
        id: 'key-default',
        quotaGroup: 'default-project',
        quotaGroupKnown: false
      })
    }
    return this.requestManager.getKeyUsageStore().order(result)
  }

  setProgressCallback(callback: (progress: GenerationProgress) => void): void {
    this.progressCallback = callback
  }

  setArchivePipelineStatusCallback(
    callback: (status: ArchivePipelineStatus) => void
  ): void {
    this.pipelineStatusCallback = callback
  }

  getArchivePipelineStatus(): ArchivePipelineStatus {
    return this.archivePipeline.getStatus()
  }

  async startArchivePipeline(courseCode?: string): Promise<ArchivePipelineStartResult> {
    if (this.updating || this.clearingQueue) throw new Error('Elaborazioni sospese per aggiornamento o svuotamento coda.')
    if (courseCode !== undefined && (typeof courseCode !== 'string' || !courseCode.trim())) throw new Error('Corso non valido.')
    const lectureIds = courseCode === undefined ? undefined : (await this.repository.readLibrary()).lectures.filter(lecture => (lecture.courseCode ?? 'Senza corso') === courseCode).map(lecture => lecture.id)
    return this.archivePipeline.start({
      trigger: 'manual',
      lectureIds,
      includeTranslation: true
    })
  }

  async resumeArchivePipeline(): Promise<ArchivePipelineStartResult> {
    if (this.updating || this.clearingQueue) throw new Error('Elaborazioni sospese per aggiornamento o svuotamento coda.')
    return this.archivePipeline.resume()
  }

  private async runAiOperation<T>(work: (signal: AbortSignal) => Promise<T>, parent?: AbortSignal, interactive = false): Promise<T> {
    if (this.updating || this.clearingQueue) throw new Error('Elaborazioni sospese: svuotamento coda o aggiornamento in corso.')
    const controller = new AbortController()
    const abort = () => controller.abort(parent?.reason)
    parent?.addEventListener('abort', abort, { once: true })
    if (parent?.aborted) abort()
    const controllers = interactive ? this.qnaControllers : this.aiControllers
    controllers.add(controller)
    try { controller.signal.throwIfAborted(); return await work(controller.signal) }
    finally { parent?.removeEventListener('abort', abort); controllers.delete(controller) }
  }

  async clearArchivePipeline(): Promise<ArchivePipelineStatus> {
    this.clearingQueue = true
    this.autoQueueEpoch++
    try {
      for (const controller of this.aiControllers) controller.abort()
      const status = await this.archivePipeline.clear()
      await this.waitForAutoProcessing()
      // Includes direct single-lesson operations and their final local saves.
      while (this.aiControllers.size) await new Promise(resolve => setTimeout(resolve, 20))
      return status
    } finally { this.clearingQueue = false }
  }

  async cancelQnaResponses(): Promise<void> {
    for (const controller of this.qnaControllers) controller.abort()
    while (this.qnaControllers.size) await new Promise(resolve => setTimeout(resolve, 20))
  }

  async prepareForUpdate(): Promise<void> {
    this.setUpdating(true)
    this.videoImporter.abortAll()
    await Promise.all([this.clearArchivePipeline(), this.cancelQnaResponses(), this.collections.stop(), this.repetition.stop()])
    while (this.publishService.isBusy()) await new Promise(resolve => setTimeout(resolve, 50))
  }

  async requestArchivePipelineStop(): Promise<ArchivePipelineStatus> {
    return this.archivePipeline.requestStop()
  }

  getAutoProcessingStatus(): { isProcessing: boolean; queueLength: number } {
    return {
      isProcessing:
        this.archivePipeline.isProcessing() || this.autoPipelineLaunch !== null,
      queueLength: 0
    }
  }

  destroy(): void {
    this.destroyed = true
    if (this.analyticsRefreshTimer) {
      clearTimeout(this.analyticsRefreshTimer)
      this.analyticsRefreshTimer = null
    }
    this.statsListeners.clear()
    void this.collections.stop()
    this.automaticPublisher.stop()
    this.videoImporter.abortAll()
    void this.archivePipeline.requestStop()
  }

  onStatsUpdated(listener: (snapshot: StudyStatsSnapshot) => void): () => void {
    this.statsListeners.add(listener)
    return () => {
      this.statsListeners.delete(listener)
    }
  }

  scheduleStatsRefresh(delayMs = 60): void {
    this.statsMutationVersion++
    if (this.destroyed) return
    if (this.analyticsRefreshTimer) clearTimeout(this.analyticsRefreshTimer)
    this.analyticsRefreshTimer = setTimeout(() => {
      this.analyticsRefreshTimer = null
      if (this.destroyed) return
      const targetVersion = this.statsMutationVersion
      void Promise.all([this.getStudyAnalytics(), this.getCourseStats()])
        .then(([analytics, courseStats]) => {
          if (this.destroyed) return
          const snapshot: StudyStatsSnapshot = {
            analytics,
            courseStats,
            updatedAt: Date.now()
          }
          for (const listener of this.statsListeners) {
            try {
              listener(snapshot)
            } catch {
              // Isolate listener errors
            }
          }
          if (this.statsMutationVersion !== targetVersion && !this.analyticsRefreshTimer) {
            this.scheduleStatsRefresh(delayMs)
          }
        })
        .catch(() => {
          // Background refresh failures are non-fatal; explicit calls still recompute.
        })
    }, delayMs)
    this.analyticsRefreshTimer.unref?.()
  }

  async waitForAutoProcessing(): Promise<void> {
    do {
      await this.autoPipelineLaunch
      await this.archivePipeline.waitForCompletion()
    } while (this.autoPipelineLaunch || this.archivePipeline.isProcessing())
  }

  queueAutomaticLectureProcessing(lectureIds: string[], explicit = false): void {
    if (this.updating || this.clearingQueue) return
    const epoch = this.autoQueueEpoch
    const launch: Promise<void> = (this.autoPipelineLaunch ?? Promise.resolve()).then(async () => {
      const settings = await this.settingsService.getSettings()
      if ((!explicit && settings.autoProcessOnImport === false) || this.updating || this.clearingQueue || epoch !== this.autoQueueEpoch) return
      const result = await this.archivePipeline.start({
        trigger: 'import',
        lectureIds,
        explicit,
        // The enabled import pipeline includes both notes languages (D-0304).
        includeTranslation: true
      })
      if (!result.started && result.status.status === 'paused') {
        this.progressCallback?.({
          jobId: result.status.runId ?? randomUUID(),
          lectureId: '',
          phase: 'error',
          message: result.status.message,
          percent: 0
        })
      }
    })
      .catch((error) => {
        logger.error(
          'auto-pipeline',
          `Impossibile avviare elaborazione post-importazione: ${
            error instanceof Error ? error.message : String(error)
          }`
        )
      })
      .finally(() => {
        if (this.autoPipelineLaunch === launch) this.autoPipelineLaunch = null
      })
    this.autoPipelineLaunch = launch
  }

  async processAutoQueue(): Promise<void> {
    // Compatibilità con chiamanti legacy: l'elaborazione è ora interamente
    // gestita dall'ArchivePipeline e non mantiene una seconda coda in memoria.
    await this.archivePipeline.waitForCompletion()
  }

  async initialize(): Promise<void> {
    const libraryStartedAt = Date.now()
    logger.init(this.rootDirectory)
    logger.info(
      'system',
      'Inizializzazione Archivio Lezionify',
      `Percorso: ${this.rootDirectory}`
    )
    await this.storage.initialize()
    await this.repository.initialize()
    await this.studyHistory.recover()
    const initialLibrary = await this.repository.readLibrary()
    await this.settingsService.initializeCoursePublicationConsent(initialLibrary.lectures.flatMap(lecture => lecture.courseCode ? [lecture.courseCode] : []))
    await this.applyScheduledLaboratories()
    await this.jobStore.initialize()
    await this.videoImporter.initialize()
    this.restoringPipeline = true
    try { await this.archivePipeline.initialize() } finally { this.restoringPipeline = false }
    logger.info(
      'performance',
      `Metadati della libreria caricati in ${Date.now() - libraryStartedAt} ms`
    )
    if ((await this.getSettings()).autoRepairMathAfterTranslation) {
      for (const lecture of initialLibrary.lectures.filter(item => item.markdownEnFileName && Object.values(item.mathRepair ?? {}).some(state => state.status === 'pending' || state.status === 'running'))) {
        setTimeout(() => this.queueMathRepair(lecture.id), 0)
      }
    }
    void this.warmUpSearchIndex()
    logger.info(
      'system',
      'Archivio inizializzato; indicizzazione dei contenuti in background'
    )
  }

  private searchIndexReady = false
  private searchIndexGeneration = 0

  private async warmUpSearchIndex(): Promise<void> {
    const generation = ++this.searchIndexGeneration
    const startedAt = Date.now()
    this.searchIndexReady = false
    try {
      const library = await this.repository.readLibrary()
      this.searchIndex.clear()
      for (let offset = 0; offset < library.lectures.length; offset += 4) {
        const documents = await Promise.all(
          library.lectures.slice(offset, offset + 4).map(async (lecture) => ({
            id: lecture.id,
            courseCode: lecture.courseCode ?? '',
            recordedAt: lecture.recordedAt ?? '',
            sourceAudioFileName: lecture.sourceAudioFileName,
            sourceTranscriptFileName: lecture.sourceTranscriptFileName ?? '',
            transcriptText: lecture.transcriptFileName
              ? ((await this.storage.readTranscript(
                  lecture.transcriptFileName
                )) ?? '')
              : '',
            markdownText: lecture.markdownFileName
              ? ((await this.storage.readMarkdown(lecture.markdownFileName)) ??
                '')
              : '',
            markdownEnText:
              lecture.markdownEnFileName && lecture.markdownFileName
                ? ((await this.storage.readMarkdownEn(
                    lecture.markdownFileName
                  )) ?? '')
                : ''
          }))
        )
        if (generation !== this.searchIndexGeneration) return
        documents.forEach((document) =>
          this.searchIndex.indexDocument(document)
        )
      }
      if (generation === this.searchIndexGeneration) {
        this.searchIndexReady = true
        logger.info(
          'performance',
          `Indice di ricerca pronto in ${Date.now() - startedAt} ms (${library.lectures.length} lezioni)`
        )
      }
    } catch {
      // Ignora errori di indicizzazione all'avvio
    }
  }

  private sortLectures(lectures: Lecture[]): Lecture[] {
    return [...lectures].sort((first, second) => {
      const firstDate = first.recordedAt ?? first.importedAt
      const secondDate = second.recordedAt ?? second.importedAt
      return firstDate.localeCompare(secondDate)
    })
  }

  async listLectures(): Promise<Lecture[]> {
    const library = await this.repository.readLibrary()
    return this.sortLectures(library.lectures)
  }

  /** Compare against the entire course, independently of the renderer's filters. */
  async getLectureWordCounts(lectureId: string): Promise<Record<string, number | null>> {
    return this.repository.runExclusive(async () => {
      const library = await this.repository.readLibrary()
      const selectedLecture = library.lectures.find(lecture => lecture.id === lectureId)
      if (!selectedLecture) throw new Error('Lezione non trovata.')
      if (!selectedLecture.courseCode) return {}
      const counts: Record<string, number | null> = {}
      const retained = new Set(library.lectures.flatMap(lecture => lecture.markdownFileName ? [lecture.markdownFileName] : []))
      for (const lecture of library.lectures) {
        if (lecture.courseCode !== selectedLecture.courseCode) continue
        counts[lecture.id] = null
        if (!lecture.markdownFileName) continue
        try {
          const info = await stat(path.join(this.storage.markdownDirectory, lecture.markdownFileName))
          const signature = `${info.size}:${info.mtimeMs}:${info.ctimeMs}`
          const cached = this.wordCountCache.get(lecture.markdownFileName)
          if (cached?.signature === signature) { counts[lecture.id] = cached.words; continue }
          const text = await this.storage.readMarkdown(lecture.markdownFileName)
          if (text !== null) {
            const words = countLectureWords(text)
            counts[lecture.id] = words
            this.wordCountCache.set(lecture.markdownFileName, { signature, words })
          }
        } catch {
          // Unreadable derivations do not invalidate the other counts.
        }
      }
      for (const name of this.wordCountCache.keys()) { if (!retained.has(name)) this.wordCountCache.delete(name) }
      return counts
    })
  }

  async selectAudioImport(kind: 'files' | 'folder'): Promise<AudioImportSelection | null> {
    if (kind !== 'files' && kind !== 'folder') throw new Error('Selezione audio non valida.')
    const selection = await dialog.showOpenDialog(kind === 'files' ? {
      title: 'Importa file audio', properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'File audio', extensions: AUDIO_DIALOG_EXTENSIONS },
        { name: 'Tutti i file', extensions: ['*'] }
      ]
    } : { title: 'Scegli la cartella audio', properties: ['openDirectory'] })
    if (selection.canceled || !selection.filePaths.length) return null
    const files = kind === 'files' ? selection.filePaths : (await readdir(selection.filePaths[0]))
      .filter(name => isKnownAudioExtension(name))
      .map(name => path.join(selection.filePaths[0], name))
    return this.prepareAudioImport(files)
  }

  async prepareAudioImport(paths: string[]): Promise<AudioImportSelection> {
    const token = randomUUID(), entries = new Map<string, string>()
    const files: AudioImportSelection['files'] = []
    for (const file of paths) {
      if (!isAudioCandidateFile(file)) continue
      const info = await stat(file).catch(() => null)
      if (!info?.isFile()) continue
      if (!isKnownAudioExtension(file)) {
        const probe = await probeAudioFile(file).catch(() => ({ hasAudio: false, durationSeconds: null }))
        if (!probe.hasAudio) continue
      }
      const id = randomUUID(), parsed = parseFileName(path.basename(file))
      entries.set(id, file)
      const recordedAt = toLocalDateTimeInput(parsed?.recordedAt ?? formatLocalCalendarDateTime(info.mtime))
      const duration = await probeAudioFile(file).catch(() => ({ durationSeconds: null }))
      const match = parsed?.courseCode ? null : await this.matchLectureToCourse(recordedAt, duration.durationSeconds ?? 0)
      const suggested = match && (match.isLaboratory || match.confidencePercentage >= 70) ? match.matchedCourseCode : null
      files.push({ id, name: path.basename(file), courseCode: parsed?.courseCode ?? suggested,
        recordedAt, ...(match ? { matchedCourseCode: match.matchedCourseCode, confidencePercentage: match.confidencePercentage, matchReason: match.reason } : {}) })
    }
    this.audioImportSession = { token, paths: entries }
    return { token, files }
  }

  cancelAudioImport(token: string): void {
    if (this.audioImportSession?.token === token) this.audioImportSession = null
  }

  async confirmAudioImport(token: string, metadata: AudioImportMetadata[], queueAfterImport?: boolean): Promise<ImportSummary> {
    if (queueAfterImport !== undefined && typeof queueAfterImport !== 'boolean') throw new Error('Scelta elaborazione non valida.')
    const session = this.audioImportSession
    if (!session || session.token !== token || !Array.isArray(metadata) || !metadata.length || metadata.length !== session.paths.size)
      throw new Error('Selezione audio scaduta o incompleta. Seleziona di nuovo i file.')
    const settings = await this.settingsService.getSettings()
    const seen = new Set<string>()
    for (const item of metadata) {
      if (!item || !session.paths.has(item.id) || seen.has(item.id) ||
        (item.courseCode !== null && !Object.hasOwn(settings.courses ?? {}, item.courseCode)) ||
        (item.title !== undefined && (typeof item.title !== 'string' || item.title.length > 240)) ||
        typeof item.recordedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.recordedAt) ||
        !parseLocalCalendarDate(item.recordedAt.slice(0, 10))) throw new Error('Corso o data/ora audio non validi.')
      seen.add(item.id)
    }
    if (this.audioImportSession !== session) throw new Error('Selezione audio scaduta. Seleziona di nuovo i file.')
    this.audioImportSession = null
    return this.importFiles(metadata.map(item => session.paths.get(item.id)!), new Map(metadata.map(item => [session.paths.get(item.id)!, item])), queueAfterImport)
  }

  // Legacy callers also stop at metadata selection; only confirmation can import.
  async selectAndImportFiles(): Promise<AudioImportSelection | null> { return this.selectAudioImport('files') }
  async selectAndImportFolder(): Promise<AudioImportSelection | null> { return this.selectAudioImport('folder') }

  setVideoImportProgressCallback(callback: (progress: VideoImportProgress) => void): void {
    this.videoImporter.setProgressCallback(callback)
  }

  async selectVideos(): Promise<VideoImportSelection | null> {
    const selection = await dialog.showOpenDialog({
      title: 'Importa uno o più video',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Video', extensions: VIDEO_EXTENSIONS }]
    })
    if (selection.canceled || !selection.filePaths.length) return null
    return this.videoImporter.select(selection.filePaths)
  }

  convertVideos(sessionId: string, orderedIds: unknown): Promise<VideoImportReady> {
    return this.videoImporter.convert(sessionId, orderedIds)
  }

  cancelVideoImport(sessionId: string): Promise<void> {
    return this.videoImporter.cancel(sessionId)
  }

  async saveVideoImport(sessionId: string, value: unknown): Promise<Lecture> {
    if (!isRecord(value) || typeof value.courseCode !== 'string' ||
        typeof value.date !== 'string' || !parseLocalCalendarDate(value.date) ||
        typeof value.startTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime) ||
        typeof value.endTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.endTime) ||
        value.endTime <= value.startTime || typeof value.title !== 'string' || value.title.length > 240 ||
        (value.queueAfterImport !== undefined && typeof value.queueAfterImport !== 'boolean')) {
      throw new Error('Indica corso, data valida e orario di fine successivo all’inizio.')
    }
    const destination = value as unknown as VideoImportDestination
    const ready = this.videoImporter.takeReady(sessionId)
    try {
      const lecture = await this.repository.runExclusive(async () => {
        await this.storage.initialize()
        await this.repository.initialize()
        const settings = await this.settingsService.getSettings()
        const course = settings.courses?.[destination.courseCode]
        if (!course || settings.archivedCourseCodes?.includes(course.code)) throw new Error('Seleziona un corso attivo configurato nell’app.')
        const library = await this.repository.readLibrary()
        const checksum = await fileChecksum(ready.outputPath)
        if (library.lectures.some(item => item.checksum === checksum)) throw new Error('Questo audio è già presente nell’archivio.')
        const id = randomUUID()
        const audioFileName = `${id}.mp3`
        const recordedAt = `${destination.date}T${destination.startTime}:00`
        const safeCourse = [...course.code].map(character => character.charCodeAt(0) < 32 || /[<>:"/\\|?*]/.test(character) ? '_' : character).join('')
        const imported: Lecture = {
          id, title: destination.title.trim() || null, courseCode: course.code, recordedAt,
          sourceAudioFileName: `${safeCourse} ${destination.date} ${destination.startTime.replace(':', '-')}.mp3`,
          sourceTranscriptFileName: null, audioFileName, transcriptFileName: null,
          markdownFileName: null, markdownEnFileName: null, byteSize: ready.ready.byteSize,
          durationSeconds: ready.ready.durationSeconds, checksum, importedAt: new Date().toISOString(),
          status: 'audio-only', studyStatus: 'da-studiare',
          videoImport: { sources: ready.sources, scheduledEndTime: destination.endTime }
        }
        try {
          await copyFile(ready.outputPath, path.join(this.storage.audioDirectory, audioFileName))
          await this.classifyLaboratory(imported)
          library.lectures.push(imported)
          await this.repository.writeLibrary(library)
        } catch (error) {
          await this.storage.deleteAudio(audioFileName).catch(() => {})
          throw error
        }
        return imported
      })
      // Persistence is complete: subsequent housekeeping must not report a failed import.
      await this.videoImporter.finish(sessionId).catch(() => {})
      try { this.searchIndex.indexDocument({
        id: lecture.id, courseCode: lecture.courseCode ?? '', recordedAt: lecture.recordedAt ?? '',
        sourceAudioFileName: lecture.sourceAudioFileName, sourceTranscriptFileName: '',
        transcriptText: '', markdownText: '', markdownEnText: ''
      }) } catch { this.searchIndexReady = false }
      // Saving alone stays local; only this explicit selection requests AI processing.
      if (destination.queueAfterImport === true) this.queueAutomaticLectureProcessing([lecture.id], true)
      return lecture
    } catch (error) {
      this.videoImporter.restoreReady(sessionId)
      throw error
    }
  }

  async readTranscript(id: string): Promise<string | null> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === id)
    if (!lecture || !lecture.transcriptFileName) return null
    return this.storage.readTranscript(lecture.transcriptFileName)
  }

  async attachTranscript(id: string): Promise<Lecture | null> {
    const selection = await dialog.showOpenDialog({
      title: 'Seleziona trascrizione TXT',
      properties: ['openFile'],
      filters: [{ name: 'Trascrizione TXT', extensions: ['txt'] }]
    })
    if (selection.canceled || selection.filePaths.length === 0) return null
    return this.attachTranscriptFromFile(id, selection.filePaths[0])
  }

  async attachTranscriptFromFile(
    id: string,
    sourcePath: string
  ): Promise<Lecture> {
    return this.repository.runExclusive(async () => {
      const library = await this.repository.readLibrary()
      const lectureIndex = library.lectures.findIndex((item) => item.id === id)
      if (lectureIndex === -1) throw new Error('Lezione non trovata.')

      const transcriptFileName = `${id}.txt`
      await this.storage.copyTranscript(sourcePath, transcriptFileName)

      const lecture = library.lectures[lectureIndex]
      const updatedLecture: Lecture = {
        ...lecture,
        sourceTranscriptFileName: path.basename(sourcePath),
        transcriptFileName,
        status: 'transcript-available'
      }
      await this.classifyLaboratory(updatedLecture)
      library.lectures[lectureIndex] = updatedLecture
      await this.repository.writeLibrary(library)

      const text = (await this.storage.readTranscript(transcriptFileName)) ?? ''
      this.searchIndex.indexDocument({
        id: updatedLecture.id,
        courseCode: updatedLecture.courseCode ?? '',
        recordedAt: updatedLecture.recordedAt ?? '',
        markdownEnText:
          updatedLecture.markdownEnFileName && updatedLecture.markdownFileName
            ? ((await this.storage.readMarkdownEn(
                updatedLecture.markdownFileName
              )) ?? '')
            : '',
        sourceAudioFileName: updatedLecture.sourceAudioFileName,
        sourceTranscriptFileName: updatedLecture.sourceTranscriptFileName ?? '',
        transcriptText: text,
        markdownText: updatedLecture.markdownFileName
          ? ((await this.storage.readMarkdown(
              updatedLecture.markdownFileName
            )) ?? '')
          : ''
      })
      if (this.automaticPublishingStarted) this.automaticPublisher.schedule()
      return updatedLecture
    })
  }

  async readMarkdown(id: string): Promise<string | null> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === id)
    if (!lecture || !lecture.markdownFileName) return null
    return this.storage.readMarkdown(lecture.markdownFileName)
  }

  async saveMarkdown(id: string, content: unknown, revision?: { expected: string; preserveEnglish: true }): Promise<void> {
    if (typeof content !== 'string' || content.length > 20_000_000) {
      throw new Error('Contenuto Markdown non valido.')
    }
    const sourceContent = content
    return this.repository.runExclusive(async () => {
      const library = await this.repository.readLibrary()
      const lectureIndex = library.lectures.findIndex((item) => item.id === id)
      if (lectureIndex === -1) throw new Error('Lezione non trovata.')

      const lecture = library.lectures[lectureIndex]
      if (revision && (!lecture.markdownFileName || await this.storage.readMarkdown(lecture.markdownFileName) !== revision.expected)) throw new Error('La dispensa è cambiata: modifica non applicata.')
      const savedContent = lecture.titleOverrides?.it ? replaceLectureTitle(sourceContent, lecture.titleOverrides.it) : sourceContent
      const markdownFileName = `${id}.md`
      await this.storage.writeMarkdown(markdownFileName, savedContent)

      const title = extractMarkdownTitle(savedContent)

      // Invalidare la versione ENG quando la ITA viene sovrascritta
      if (lecture.markdownEnFileName && !revision?.preserveEnglish) {
        await this.storage.deleteMarkdownEn(markdownFileName)
      }

      library.lectures[lectureIndex] = {
        ...lecture,
        markdownFileName,
        markdownEnFileName: revision?.preserveEnglish ? lecture.markdownEnFileName : null,
        markdownEnNeedsUpdate: Boolean(revision?.preserveEnglish && lecture.markdownEnFileName),
        title: title ?? lecture.title
      }
      await this.repository.writeLibrary(library)

      this.searchIndex.indexDocument({
        id: lecture.id,
        courseCode: lecture.courseCode ?? '',
        recordedAt: lecture.recordedAt ?? '',
        markdownEnText:
          lecture.markdownEnFileName && lecture.markdownFileName
            ? ((await this.storage.readMarkdownEn(lecture.markdownFileName)) ??
              '')
            : '',
        sourceAudioFileName: lecture.sourceAudioFileName,
        sourceTranscriptFileName: lecture.sourceTranscriptFileName ?? '',
        transcriptText: lecture.transcriptFileName
          ? ((await this.storage.readTranscript(lecture.transcriptFileName)) ??
            '')
          : '',
        markdownText: savedContent
      })
      if (this.automaticPublishingStarted) this.automaticPublisher.schedule()
    })
  }

  async renameLectureTitles(id: string, value: unknown): Promise<Lecture> {
    validateLectureTitles(value)
    const titles = Object.fromEntries(Object.entries(value).map(([language, title]) => [language, title.trim()]))
    return this.repository.runExclusive(async () => {
      const library = await this.repository.readLibrary()
      const index = library.lectures.findIndex(item => item.id === id)
      if (index < 0) throw new Error('Lezione non trovata.')
      const lecture = library.lectures[index]
      const fileName = lecture.markdownFileName ?? `${id}.md`
      const italian = lecture.markdownFileName ? await this.storage.readMarkdown(fileName) : null
      const english = lecture.markdownEnFileName ? await this.storage.readMarkdownEn(fileName) : null
      const transcript = lecture.transcriptFileName ? await this.storage.readTranscript(lecture.transcriptFileName) : null
      const nextItalian = titles.it && italian !== null ? replaceLectureTitle(italian, titles.it) : italian
      const nextEnglish = titles.en && english !== null ? replaceLectureTitle(english, titles.en) : english
      const updated: Lecture = { ...lecture, titleOverrides: { ...lecture.titleOverrides, ...titles },
        ...(titles.it ? { title: titles.it } : {}) }
      const writes: Array<{ write: (text: string) => Promise<void>; before: string; after: string }> = []
      if (italian !== null && nextItalian !== null && italian !== nextItalian) writes.push({
        write: text => this.storage.writeMarkdown(fileName, text), before: italian, after: nextItalian })
      if (english !== null && nextEnglish !== null && english !== nextEnglish) writes.push({
        write: text => this.storage.writeMarkdownEn(fileName, text), before: english, after: nextEnglish })
      const attempted: typeof writes = []
      try {
        for (const write of writes) { attempted.push(write); await write.write(write.after) }
        library.lectures[index] = updated
        await this.repository.writeLibrary(library)
      } catch (error) {
        const restored = await Promise.allSettled(attempted.map(write => write.write(write.before)))
        if (restored.some(result => result.status === 'rejected')) {
          throw new Error('Salvataggio dei titoli interrotto. Verifica le dispense e riprova.', { cause: error })
        }
        throw new Error('Impossibile salvare i titoli. Le modifiche non sono state applicate.', { cause: error })
      }
      try {
        this.searchIndex.indexDocument({ id, courseCode: lecture.courseCode ?? '', recordedAt: lecture.recordedAt ?? '',
          sourceAudioFileName: lecture.sourceAudioFileName, sourceTranscriptFileName: lecture.sourceTranscriptFileName ?? '',
          transcriptText: transcript ?? '', markdownText: nextItalian ?? '', markdownEnText: nextEnglish ?? '' })
      } catch { this.searchIndexReady = false }
      if (this.automaticPublishingStarted) this.automaticPublisher.schedule()
      return updated
    })
  }

  async updateLecture(
    id: string,
    updates: unknown
  ): Promise<Lecture> {
    validateLectureUpdate(updates)
    return this.repository.runExclusive(async () => {
      await this.studyHistory.recover()
      const library = await this.repository.readLibrary()
      const lectureIndex = library.lectures.findIndex((item) => item.id === id)
      if (lectureIndex === -1) throw new Error('Lezione non trovata.')

      const lecture = library.lectures[lectureIndex]
      let completion: string | undefined
      if (updates.studyStatus && updates.studyStatus !== 'completata' && lecture.studyStatus === 'completata') await this.studyHistory.reset(id)
      if (updates.studyStatus === 'completata' && lecture.studyStatus !== 'completata') {
        // Validate the source against the actual archive, not a renderer claim.
        const italian = lecture.markdownFileName ? await this.storage.readMarkdown(lecture.markdownFileName) : null
        const english = lecture.markdownFileName && lecture.markdownEnFileName ? await this.storage.readMarkdownEn(lecture.markdownFileName) : null
        completion = await this.studyHistory.prepareCompletion(id, updates.studyCheckpoint,
          italian ? `${contentFingerprint(italian)}:${english ? contentFingerprint(english) : ''}` : null)
      }
      const updatedLecture: Lecture = {
        ...lecture,
        ...(completion ? { studyCompletionOperationId: completion } : {}),
        title: updates.title !== undefined ? updates.title : lecture.title,
        ...(updates.isLaboratory !== undefined ? { isLaboratory: updates.isLaboratory } : {}),
        courseCode:
          updates.courseCode !== undefined
            ? updates.courseCode?.trim() || null
            : lecture.courseCode,
        recordedAt:
          updates.recordedAt !== undefined
            ? updates.recordedAt?.trim() || null
            : lecture.recordedAt,
        studyStatus:
          updates.studyStatus !== undefined
            ? updates.studyStatus
            : lecture.studyStatus
      }
      if (updates.isLaboratory !== undefined) delete updatedLecture.laboratorySource
      await this.classifyLaboratory(updatedLecture)
      library.lectures[lectureIndex] = updatedLecture
      try { await this.repository.writeLibrary(library) }
      catch (error) { await this.studyHistory.recover(); throw error }
      // Metadata is committed; recovery can finish this projection after any interruption.
      try { await this.studyHistory.finishCompletion(id, completion) }
      catch { logger.warn('study-history', 'Completamento dello storico da recuperare al prossimo accesso.') }

      const transcriptText = updatedLecture.transcriptFileName
        ? ((await this.storage.readTranscript(
            updatedLecture.transcriptFileName
          )) ?? '')
        : ''
      const markdownText = updatedLecture.markdownFileName
        ? ((await this.storage.readMarkdown(updatedLecture.markdownFileName)) ??
          '')
        : ''

      this.searchIndex.indexDocument({
        id: updatedLecture.id,
        courseCode: updatedLecture.courseCode ?? '',
        recordedAt: updatedLecture.recordedAt ?? '',
        markdownEnText:
          updatedLecture.markdownEnFileName && updatedLecture.markdownFileName
            ? ((await this.storage.readMarkdownEn(
                updatedLecture.markdownFileName
              )) ?? '')
            : '',
        sourceAudioFileName: updatedLecture.sourceAudioFileName,
        sourceTranscriptFileName: updatedLecture.sourceTranscriptFileName ?? '',
        transcriptText,
        markdownText
      })
      if (this.automaticPublishingStarted) this.automaticPublisher.schedule()
      return updatedLecture
    })
  }

  async deleteLecture(id: string): Promise<boolean> {
    return this.repository.runExclusive(async () => {
      const library = await this.repository.readLibrary()
      const lecture = library.lectures.find((item) => item.id === id)
      if (!lecture) return false

      const staging = await this.storage.stageLectureFiles(lecture)
      try {
        library.lectures = library.lectures.filter((item) => item.id !== id)
        await this.repository.writeLibrary(library)
      } catch (error) {
        await this.storage.restoreStagedFiles(staging)
        throw error
      }
      this.searchIndex.removeDocument(id)
      await this.storage.purgeStagedFiles(staging).catch((error) => {
        logger.warn(
          'delete',
          `Pulizia differita per la lezione ${id}`,
          String(error)
        )
      })
      await this.jobStore.deleteForLecture(id).catch((error) => {
        logger.warn(
          'delete',
          `Pulizia checkpoint AI differita per la lezione ${id}`,
          String(error)
        )
      })
      return true
    })
  }

  private readonly playbackCacheJobs = new Map<string, Promise<string>>()

  async getAudioFilePath(id: string): Promise<string | null> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === id)
    if (!lecture) return null
    return this.storage.getAudioFilePath(lecture.audioFileName)
  }

  /**
   * Returns a file playable by Chromium <audio>. Preserves the original audio untouched:
   * native formats stream directly; non-native formats (e.g. WMA, AMR, AIFF) use a cached MP3 derivative.
   */
  async getPlayableAudioFilePath(id: string): Promise<string | null> {
    const originalPath = await this.getAudioFilePath(id)
    if (!originalPath) return null
    if (audioMimeTypeForPlayback(originalPath)) return originalPath
    const cachedPath = path.join(this.storage.playbackCacheDirectory, `${id}.mp3`)
    const cachedStat = await stat(cachedPath).catch(() => null)
    if (cachedStat?.isFile() && cachedStat.size > 0) return cachedPath
    let job = this.playbackCacheJobs.get(id)
    if (!job) {
      job = transcodeToPlayableMp3(originalPath, cachedPath)
        .then(() => cachedPath)
        .finally(() => { this.playbackCacheJobs.delete(id) })
      this.playbackCacheJobs.set(id, job)
    }
    return job
  }

  async searchFullText(query: string): Promise<string[]> {
    const trimmed = query.trim().toLowerCase()
    if (!trimmed) return []

    // 1. Fast path with in-memory search index
    const indexedMatches = this.searchIndex.search(trimmed)
    if (this.searchIndexReady || indexedMatches.length > 0) {
      return indexedMatches
    }

    // 2. Fallback in-memory matching on metadata
    const library = await this.repository.readLibrary()
    const matchingIds: string[] = []

    for (const lecture of library.lectures) {
      const matchMeta =
        lecture.sourceAudioFileName.toLowerCase().includes(trimmed) ||
        (lecture.courseCode &&
          lecture.courseCode.toLowerCase().includes(trimmed)) ||
        (lecture.recordedAt &&
          lecture.recordedAt.toLowerCase().includes(trimmed)) ||
        (lecture.sourceTranscriptFileName &&
          lecture.sourceTranscriptFileName.toLowerCase().includes(trimmed))

      if (matchMeta) {
        matchingIds.push(lecture.id)
        continue
      }

      if (lecture.transcriptFileName) {
        const transcriptContent = await this.storage.readTranscript(
          lecture.transcriptFileName
        )
        if (
          transcriptContent &&
          transcriptContent.toLowerCase().includes(trimmed)
        ) {
          matchingIds.push(lecture.id)
          continue
        }
      }

      if (lecture.markdownFileName) {
        const mdContent = await this.storage.readMarkdown(
          lecture.markdownFileName
        )
        if (mdContent && mdContent.toLowerCase().includes(trimmed)) {
          matchingIds.push(lecture.id)
          continue
        }
        if (lecture.markdownEnFileName) {
          const enContent = await this.storage.readMarkdownEn(
            lecture.markdownFileName
          )
          if (enContent?.toLowerCase().includes(trimmed))
            matchingIds.push(lecture.id)
        }
      }
    }

    return matchingIds
  }

  async getKeyUsage(keys?: unknown) {
    if (keys !== undefined && (!Array.isArray(keys) || keys.length > 50 || keys.some(key => typeof key !== 'string' || key.length > 500))) throw new Error('Elenco chiavi non valido.')
    const configured = keys as string[] | undefined ?? (await this.settingsService.getSettings()).apiKeys
    return configured.map(key => this.requestManager.getKeyUsageStore().summary(key))
  }

  async getSettings(): Promise<AppSettings> {
    return this.publicSettings(await this.settingsService.getSettings())
  }

  async saveSettings(settings: unknown): Promise<AppSettings> {
    const saved = await this.settingsService.saveSettings(settings)
    if (isRecord(settings) && settings.courses !== undefined) await this.applyScheduledLaboratories()
    if (this.automaticPublishingStarted) this.automaticPublisher.schedule()
    return this.publicSettings(saved)
  }

  private publicSettings(settings: AppSettings): AppSettings {
    const output = { ...settings }
    if (settings.publishing) {
      const publishing = { ...settings.publishing }
      delete publishing.githubToken
      output.publishing = publishing
    }
    return output
  }

  initializePublishing(): Promise<void> {
    return this.publishService.initialize()
  }

  async startAutomaticPublishing(): Promise<void> {
    this.automaticPublishingStarted = true
    const settings = (await this.settingsService.getSettings()).publishing
    if (settings?.enabled && settings.autoPublishOnStartup) this.automaticPublisher.schedule(0)
  }

  async publishLectures(): Promise<PublishResult> {
    if (this.archivePipeline.isProcessing()) {
      return { published: 0, skipped: 0, errors: ['Attendi il completamento della pipeline prima di pubblicare.'] }
    }
    return this.publishService.publishNew()
  }

  getPublishingStatus(): Promise<PublishingStatus> {
    return this.publishService.getStatus()
  }

  async autoPublishLectures(onStartup: boolean): Promise<void> {
    const settings = (await this.settingsService.getSettings()).publishing
    if (!settings?.enabled || (onStartup && !settings.autoPublishOnStartup)) return
    if (this.automaticPublishingStarted) { this.automaticPublisher.schedule(0); return }
    const result = await this.publishLectures()
    if (result.published) logger.info('publishing', `Pubblicate ${result.published} lezioni.`)
    if (result.errors.length) logger.warn('publishing', 'Pubblicazione non completata; consulta lo stato di pubblicazione.')
  }

  async testApiKey(apiKey: string): Promise<TestApiKeyResult> {
    return this.geminiService.testApiKey(apiKey)
  }

  async generateLectureNotes(
    id: string,
    jobId: string = randomUUID(),
    signal?: AbortSignal,
    options?: { skipCourseLogistics?: boolean }
  ): Promise<GenerationResult> {
    return this.runAiOperation(
      s => this.generateLectureNotesWork(id, jobId, s, options),
      signal
    )
  }

  private async generateLectureNotesWork(
    id: string,
    jobId: string,
    signal: AbortSignal,
    options?: { skipCourseLogistics?: boolean }
  ): Promise<GenerationResult> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === id)
    if (!lecture) {
      return { success: false, failureKind: 'not_found', error: 'Lezione non trovata.' }
    }

    if (lecture.markdownFileName && lecture.examNotesStatus === 'failed') {
      return this.retryExamNotesWork(id, signal)
    }

    if (!lecture.transcriptFileName) {
      return {
        success: false,
        failureKind: 'input',
        error:
          'Questa lezione non ha una trascrizione associata. Associa prima un file TXT.'
      }
    }

    const transcript = await this.readTranscript(id)
    if (!transcript || !transcript.trim()) {
      return { success: false, failureKind: 'input', error: 'Il file di trascrizione è vuoto.' }
    }

    const settings = await this.settingsService.getSettings()
    const managedKeys = await this.getManagedKeys()
    if (managedKeys.length === 0) {
      return {
        success: false,
        failureKind: 'authentication',
        error:
          'Nessuna chiave API Gemini configurata. Inseriscila nelle Impostazioni (⚙️).'
      }
    }

    try {
      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'segmenting',
        message: 'Inizializzazione elaborazione AI con Google Gemini…',
        percent: 5
      })

      let examNotesStatus: Lecture['examNotesStatus']
      const generatedMarkdown = await this.geminiService.generateLectureNotes({
        onExamNotesStatus: status => { examNotesStatus = status },
        signal,
        keys: managedKeys,
        lectureId: id,
        model: settings.model,
        transcript,
        courseCode: lecture.courseCode,
        recordedAt: lecture.recordedAt,
        sourceAudioFileName: lecture.sourceAudioFileName,
        onProgress: (step, percent, meta) => {
          logger.info('ai-notes', notesProgressMessage(step, percent), JSON.stringify({ lectureId: id, jobId, percent }))
          this.progressCallback?.({
            jobId,
            lectureId: id,
            phase:
              percent < 30
                ? 'segmenting'
                : percent < 85
                  ? 'sections'
                  : 'assembling',
            message: step,
            percent,
            ...(meta || {})
          })
        }
      })

      await this.saveMarkdown(id, generatedMarkdown)
      await this.repository.runExclusive(async () => {
        const library = await this.repository.readLibrary()
        const current = library.lectures.find(item => item.id === id)
        if (current) {
          current.examNotesStatus = examNotesStatus
          if (current.courseCode) current.courseLogisticsStatus = 'pending'
          await this.repository.writeLibrary(library)
        }
      })

      if (lecture.courseCode && !options?.skipCourseLogistics) {
        const logisticsResult = await this.syncCourseLogisticsWork(id, jobId, signal)
        if (!logisticsResult.success) {
          logger.warn(
            'course-logistics',
            'Informazioni del corso non aggiornate; la dispensa resta salvata e la fase resta da completare.',
            JSON.stringify({ lectureId: id, jobId, failureKind: logisticsResult.failureKind })
          )
        }
      }

      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'completed',
        message: 'Dispensa didattica completata e salvata!',
        percent: 100
      })
      logger.info('ai-notes', 'Dispensa didattica salvata.', JSON.stringify({ lectureId: id, jobId }))
      return { success: true, markdown: generatedMarkdown }
    } catch (error) {
      const failure = error instanceof PipelineSourceChangedError
        ? { success: false as const, failureKind: 'source_changed' as const, error: error.message }
        : pipelineFailureFromError(error)
      const message = failure.error
      logger.error(
        'ai-notes',
        `Errore generazione dispensa per lezione ${id}: ${message}`
      )
      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'error',
        message,
        percent: 0
      })
      return failure
    }
  }

  async syncCourseLogistics(
    id: string,
    jobId: string = randomUUID(),
    signal?: AbortSignal
  ): Promise<GenerationResult> {
    return this.runAiOperation(
      s => this.syncCourseLogisticsWork(id, jobId, s),
      signal
    )
  }

  private async syncCourseLogisticsWork(
    id: string,
    jobId: string,
    signal: AbortSignal
  ): Promise<GenerationResult> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === id)
    if (!lecture) {
      return { success: false, failureKind: 'not_found', error: 'Lezione non trovata.' }
    }
    if (!lecture.courseCode) {
      return { success: true }
    }
    if (!lecture.transcriptFileName) {
      return {
        success: false,
        failureKind: 'input',
        error: 'Trascrizione non disponibile per aggiornare le note del corso.'
      }
    }
    const transcript = await this.readTranscript(id)
    if (!transcript || !transcript.trim()) {
      return { success: false, failureKind: 'input', error: 'Il file di trascrizione è vuoto.' }
    }
    const settings = await this.settingsService.getSettings()
    const managedKeys = await this.getManagedKeys()
    if (managedKeys.length === 0) {
      return {
        success: false,
        failureKind: 'authentication',
        error:
          'Nessuna chiave API Gemini configurata. Inseriscila nelle Impostazioni (⚙️).'
      }
    }

    try {
      logger.info(
        'course-logistics',
        'Estrazione delle informazioni sul corso e sull’esame.',
        JSON.stringify({ lectureId: id, jobId })
      )
      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'logistics',
        message: 'Estrazione nozioni logistiche d’esame per la materia…',
        percent: 95
      })

      const extractedInfo = await this.geminiService.extractCourseLogistics({
        recordedAt: lecture.recordedAt,
        signal,
        keys: managedKeys,
        model: settings.model,
        transcript
      })

      if (extractedInfo) {
        const mutex = this.getCourseLogisticsMutex(lecture.courseCode)
        await mutex.runExclusive(async () => {
          const existingInfo = await this.readCourseInfo(lecture.courseCode!)
          if (!existingInfo) {
            await this.writeCourseInfo(
              lecture.courseCode!,
              `# Informazioni sul Corso e l'Esame: ${lecture.courseCode}\n\n${extractedInfo}`
            )
          } else {
            logger.info(
              'course-logistics',
              'Unione delle nuove informazioni con le note del corso esistenti.',
              JSON.stringify({ lectureId: id, jobId })
            )
            const mergedInfo = await this.geminiService.mergeCourseLogistics({
              signal,
              keys: managedKeys,
              model: settings.model,
              existingInfo,
              newExtractedInfo: extractedInfo
            })
            await this.writeCourseInfo(lecture.courseCode!, mergedInfo)
          }
        })
      }

      const nextStatus: Lecture['courseLogisticsStatus'] = extractedInfo ? 'updated' : 'absent'
      await this.repository.runExclusive(async () => {
        const currentLibrary = await this.repository.readLibrary()
        const current = currentLibrary.lectures.find((item) => item.id === id)
        if (current) {
          current.courseLogisticsStatus = nextStatus
          await this.repository.writeLibrary(currentLibrary)
        }
      })

      logger.info(
        'course-logistics',
        extractedInfo
          ? 'Informazioni del corso aggiornate.'
          : 'Nessuna nuova informazione sul corso rilevata.',
        JSON.stringify({ lectureId: id, jobId })
      )
      return { success: true }
    } catch (error) {
      const failure = pipelineFailureFromError(error)
      const nextStatus: Lecture['courseLogisticsStatus'] =
        failure.failureKind === 'cancelled' ? 'pending' : 'failed'
      await this.repository.runExclusive(async () => {
        const currentLibrary = await this.repository.readLibrary()
        const current = currentLibrary.lectures.find((item) => item.id === id)
        if (current) {
          current.courseLogisticsStatus = nextStatus
          await this.repository.writeLibrary(currentLibrary)
        }
      }).catch(() => {})
      logger.warn(
        'course-logistics',
        'Informazioni del corso non aggiornate; la dispensa resta salvata.',
        JSON.stringify({ lectureId: id, jobId, failureKind: failure.failureKind })
      )
      return failure
    }
  }

  async generateAllMissingNotes(): Promise<BatchGenerationSummary> {
    const library = await this.repository.readLibrary()
    const candidates = library.lectures.filter(
      (l) => l.status === 'transcript-available' && !l.markdownFileName
    )
    return this.generateSelectedNotes(candidates.map((l) => l.id))
  }

  async generateSelectedNotes(
    lectureIds: string[],
    jobId: string = randomUUID()
  ): Promise<BatchGenerationSummary> {
    const library = await this.repository.readLibrary()
    const summary: BatchGenerationSummary = {
      total: lectureIds.length,
      succeeded: 0,
      failed: 0,
      results: []
    }

    for (const id of lectureIds) {
      const lecture = library.lectures.find((item) => item.id === id)
      if (!lecture) {
        summary.failed++
        summary.results.push({
          id,
          courseCode: null,
          success: false,
          error: 'Lezione non trovata.'
        })
        continue
      }

      const res = await this.generateLectureNotes(id, jobId)
      if (res.success) {
        summary.succeeded++
        summary.results.push({
          id,
          courseCode: lecture.courseCode,
          success: true
        })
      } else {
        summary.failed++
        summary.results.push({
          id,
          courseCode: lecture.courseCode,
          success: false,
          error: res.error
        })
      }
    }

    return summary
  }

  async readMarkdownEn(id: string): Promise<string | null> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === id)
    if (!lecture || !lecture.markdownEnFileName) return null
    return this.storage.readMarkdownEn(lecture.markdownFileName ?? `${id}.md`)
  }

  async getTranslationCandidates(): Promise<Lecture[]> {
    const library = await this.repository.readLibrary()
    return this.sortLectures(
      library.lectures.filter(
        (l) => l.markdownFileName && (!l.markdownEnFileName || Boolean(l.markdownEnNeedsUpdate))
      )
    )
  }

  async getTranslationRecovery(id: string) {
    const lecture = (await this.repository.readLibrary()).lectures.find(item => item.id === id)
    if (!lecture) throw new Error('Lezione non trovata.')
    const saved = await this.jobStore.loadTranslationCheckpoint(id)
    if (!saved) return { completed: 0, total: 0, stale: false }
    const markdown = lecture.markdownFileName ? await this.storage.readMarkdown(lecture.markdownFileName) : null
    const hash = markdown ? this.jobStore.computeSourceHash(prepareTranslation(markdown).sections.join('')) : ''
    return { completed: Object.keys(saved.sections ?? {}).length, total: saved.total, stale: saved.sourceHash !== hash, error: saved.error, updatedAt: saved.updatedAt }
  }

  async retryExamNotes(id: string, signal?: AbortSignal): Promise<GenerationResult> {
    return this.runAiOperation(s => this.retryExamNotesWork(id, s), signal)
  }

  private async retryExamNotesWork(id: string, signal: AbortSignal): Promise<GenerationResult> {
      try {
        const lecture = (await this.repository.readLibrary()).lectures.find(item => item.id === id)
        if (!lecture?.markdownFileName || !lecture.transcriptFileName) throw new Error('Dispensa o trascrizione non disponibile.')
        const expected = await this.storage.readMarkdown(lecture.markdownFileName)
        const transcript = await this.storage.readTranscript(lecture.transcriptFileName)
        if (!expected || !transcript) throw new Error('Dispensa o trascrizione vuota.')
        const keys = await this.getManagedKeys()
        if (!keys.length) throw new Error('Configura una chiave Gemini nelle Impostazioni.')
        const notes = await this.geminiService.extractExamNotes({ recordedAt: lecture.recordedAt, keys, model: (await this.settingsService.getSettings()).model, transcript, courseCode: lecture.courseCode, signal })
        if (signal.aborted) throw new Error('Estrazione annullata.')
        if (await this.storage.readTranscript(lecture.transcriptFileName) !== transcript) throw new Error('La trascrizione è cambiata. Riprova.')
        const markdown = notes ? expected.trimEnd() + '\n\n---\n\n' + notes : expected
        if (notes) await this.saveMarkdown(id, markdown, { expected, preserveEnglish: true })
        await this.repository.runExclusive(async () => {
          const library = await this.repository.readLibrary()
          const current = library.lectures.find(item => item.id === id)
          if (!current?.markdownFileName || await this.storage.readMarkdown(current.markdownFileName) !== markdown) throw new Error('La dispensa e cambiata. Riprova.')
          current.examNotesStatus = notes ? 'present' : 'absent'
          await this.repository.writeLibrary(library)
        })
        return { success: true, markdown }
      } catch (error) { return pipelineFailureFromError(error) }
  }

  async getMathRepairStatus(id: string) {
    return (await this.repository.readLibrary()).lectures.find(item => item.id === id)?.mathRepair ?? {}
  }

  private async setMathRepairStatus(id: string, language: 'it' | 'en', status: 'pending' | 'running' | 'completed' | 'failed', error?: string) {
    await this.repository.runExclusive(async () => {
      const library = await this.repository.readLibrary(), lecture = library.lectures.find(item => item.id === id)
      if (!lecture) throw new Error('Lezione non trovata.')
      lecture.mathRepair = { ...lecture.mathRepair, [language]: { status, at: new Date().toISOString(), ...(error ? { error } : {}) } }
      await this.repository.writeLibrary(library)
    })
  }

  async repairLectureMath(id: string, language: 'it' | 'en'): Promise<GenerationResult & { changed?: number }> {
    if (language !== 'it' && language !== 'en') throw new Error('Lingua non valida.')
    const repairKey = `${id}:${language}`
    if (this.mathRepairBusy.has(repairKey)) return { success: false, error: 'Riparazione già in corso. Attendi il risultato.' }
    this.mathRepairBusy.add(repairKey)
    try { return await this.runAiOperation(async signal => {
      try {
        const lecture = (await this.repository.readLibrary()).lectures.find(item => item.id === id)
        if (!lecture?.markdownFileName || (language === 'en' && !lecture.markdownEnFileName)) throw new Error('Dispensa non disponibile.')
        const expected = language === 'it' ? await this.storage.readMarkdown(lecture.markdownFileName) : await this.storage.readMarkdownEn(lecture.markdownFileName)
        if (!expected) throw new Error('Dispensa vuota o non disponibile.')
        await this.setMathRepairStatus(id, language, 'running')
        const broken = brokenFormulas(expected)
        let repaired = { markdown: expected, changed: 0 }
        if (broken.length) {
          const settings = await this.getSettings(), keys = await this.getManagedKeys()
          if (!keys.length) throw new Error('Configura una chiave Gemini per correggere le formule.')
          logger.info('math-repair', 'Riparazione Gemini di sole formule non valide.', JSON.stringify({ lectureId: id, language, formulas: broken.length }))
          repaired = await repairMathDocument(expected, formulas => this.geminiService.repairMath({ keys: settings.autoRotateOnQuota ? keys : keys.slice(0,1), model: settings.model, formulas: formulas.map(({id,latex,display}) => ({id,latex,display})), signal }))
          await this.repository.runExclusive(async () => {
            const library = await this.repository.readLibrary(), current = library.lectures.find(item => item.id === id)
            if (!current || current.markdownFileName !== lecture.markdownFileName || (language === 'en' && !current.markdownEnFileName)) throw new Error('La dispensa è cambiata. Riprova.')
            const currentText = language === 'it' ? await this.storage.readMarkdown(current.markdownFileName!) : await this.storage.readMarkdownEn(current.markdownFileName!)
            if (currentText !== expected || signal.aborted) throw new Error('La dispensa è cambiata o la riparazione è stata annullata. Nessuna modifica applicata.')
            await this.storage.backupMathRepair(id, language, expected)
            if (language === 'it') await this.storage.writeMarkdown(current.markdownFileName!, repaired.markdown)
            else await this.storage.writeMarkdownEn(current.markdownFileName!, repaired.markdown)
            // Syntax-only repair preserves the other language and its translation status.
            this.searchIndex.indexDocument({ id, courseCode: current.courseCode ?? '', recordedAt: current.recordedAt ?? '', sourceAudioFileName: current.sourceAudioFileName, sourceTranscriptFileName: current.sourceTranscriptFileName ?? '', transcriptText: current.transcriptFileName ? await this.storage.readTranscript(current.transcriptFileName) ?? '' : '', markdownText: language === 'it' ? repaired.markdown : await this.storage.readMarkdown(current.markdownFileName!) ?? '', markdownEnText: language === 'en' ? repaired.markdown : await this.storage.readMarkdownEn(current.markdownFileName!) ?? '' })
          })
        }
        await this.setMathRepairStatus(id, language, 'completed')
        if (repaired.changed && this.automaticPublishingStarted) this.automaticPublisher.schedule()
        return { success: true, ...repaired }
      } catch (error) {
        const failure = pipelineFailureFromError(error)
        await this.setMathRepairStatus(id, language, 'failed', failure.error).catch(() => {})
        return failure
      }
    }) } finally { this.mathRepairBusy.delete(repairKey) }
  }

  private queueMathRepair(id: string) {
    this.mathRepairQueue = this.mathRepairQueue.catch(() => {}).then(async () => {
      for (const language of ['it', 'en'] as const) {
        if (!(await this.getSettings()).autoRepairMathAfterTranslation) {
          await this.setMathRepairStatus(id, language, 'failed', 'Riparazione automatica disattivata. Puoi usare il pulsante manuale.')
          continue
        }
        await this.repairLectureMath(id, language)
      }
    }).catch(() => { logger.warn('math-repair', 'Riparazione automatica non completata. Riprova dalla dispensa.') })
  }

  async translateLectureNotes(id: string, jobId: string = randomUUID(), signal?: AbortSignal): Promise<GenerationResult> {
    return this.runAiOperation(s => this.translateLectureNotesWork(id, jobId, s), signal)
  }

  private async translateLectureNotesWork(id: string, jobId: string, signal: AbortSignal): Promise<GenerationResult> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === id)
    if (!lecture) {
      return { success: false, failureKind: 'not_found', error: 'Lezione non trovata.' }
    }

    if (!lecture.markdownFileName) {
      return {
        success: false,
        failureKind: 'input',
        error: 'Questa lezione non ha ancora una dispensa ITA. Generala prima.'
      }
    }

    const markdownIta = await this.storage.readMarkdown(
      lecture.markdownFileName
    )
    if (!markdownIta || !markdownIta.trim()) {
      return { success: false, failureKind: 'input', error: 'La dispensa ITA è vuota.' }
    }

    const settings = await this.settingsService.getSettings()
    const managedKeys = await this.getManagedKeys()
    if (managedKeys.length === 0) {
      return {
        success: false,
        failureKind: 'authentication',
        error:
          'Nessuna chiave API Gemini configurata. Inseriscila nelle Impostazioni (⚙️).'
      }
    }

    let attemptSaved = false
    try {
      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'segmenting',
        message: 'Traduzione dell’intera dispensa in inglese; controllo delle sezioni prima del salvataggio…',
        percent: 10
      })

      logger.info('translation', 'Traduzione della dispensa in inglese avviata.', JSON.stringify({ lectureId: id, jobId }))

      // Il GeminiRequestManager possiede integralmente retry, rotazione chiavi,
      // cooldown e fallback modello. Un ciclo esterno qui duplicava il pool e
      // poteva trasformare una singola traduzione in decine di richieste.
      const translatedMarkdown = await this.geminiService.translateToEnglish({
        signal,
        keys: managedKeys,
        model: settings.model,
        markdownIta,
        checkpoint: await this.jobStore.loadTranslationCheckpoint(id),
        onCheckpoint: value => this.jobStore.saveTranslationCheckpoint(id, value),
        onProgress: (completed, total) => {
          this.progressCallback?.({ jobId, lectureId: id, phase: 'segmenting', percent: 10 + Math.floor(75 * completed / total),
            message: `Traduzione inglese: ${completed} di ${total} sezioni validate e recuperabili; verifica finale prima del salvataggio…` })
        },
        onAttempt: async (raw, preview, repair) => {
          await this.repository.runExclusive(async () => {
            const current = (await this.repository.readLibrary()).lectures.find(item => item.id === id)
            if (!current || current.markdownFileName !== lecture.markdownFileName || await this.storage.readMarkdown(current.markdownFileName!) !== markdownIta)
              throw new PipelineSourceChangedError('La dispensa è cambiata durante la traduzione. Riprova.')
            await this.storage.writeTranslationAttempt(current.markdownFileName!, raw, preview, repair)
            attemptSaved = true
          })
        },
        jobId: `translation:${jobId}:${id}`,
        onRetry: (attempt, delayMs, reason) => {
          this.progressCallback?.({
            jobId,
            lectureId: id,
            phase: 'segmenting',
            message: `Tentativo ${attempt}: ${reason} Attendo ${Math.ceil(delayMs / 1000)}s…`,
            percent: 10,
            attempt,
            delayMs
          })
        }
      })

      // Aggiorna il record nel repository
      await this.repository.runExclusive(async () => {
        const lib = await this.repository.readLibrary()
        const idx = lib.lectures.findIndex((item) => item.id === id)
        const current = lib.lectures[idx]
        if (
          !current ||
          current.markdownFileName !== lecture.markdownFileName ||
          (await this.storage.readMarkdown(current.markdownFileName!)) !==
            markdownIta
        )
          throw new PipelineSourceChangedError(
            'La dispensa è cambiata durante la traduzione. Riprova.'
          )
        const savedTranslation = current.titleOverrides?.en ? replaceLectureTitle(translatedMarkdown, current.titleOverrides.en) : translatedMarkdown
        await this.storage.writeMarkdownEn(
          current.markdownFileName!,
          savedTranslation
        )
        lib.lectures[idx] = {
          ...lib.lectures[idx],
          markdownEnFileName: `${id}_en.md`,
          markdownEnNeedsUpdate: false
        }
        await this.repository.writeLibrary(lib)
        this.searchIndex.indexDocument({
          id,
          courseCode: current.courseCode ?? '',
          recordedAt: current.recordedAt ?? '',
          sourceAudioFileName: current.sourceAudioFileName,
          sourceTranscriptFileName: current.sourceTranscriptFileName ?? '',
          transcriptText: current.transcriptFileName
            ? ((await this.storage.readTranscript(current.transcriptFileName)) ?? '')
            : '',
          markdownText: markdownIta,
          markdownEnText: savedTranslation
        })
      })

      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'completed',
        message: 'Traduzione inglese completata e salvata!',
        percent: 100
      })
      logger.info('translation', 'Traduzione inglese salvata.', JSON.stringify({ lectureId: id, jobId }))
      if ((await this.getSettings()).autoRepairMathAfterTranslation) {
        await this.setMathRepairStatus(id, 'it', 'pending')
        await this.setMathRepairStatus(id, 'en', 'pending')
        // A separate queued operation: reading can begin as soon as translation is saved.
        setTimeout(() => this.queueMathRepair(id), 0)
      }

      if (this.automaticPublishingStarted) this.automaticPublisher.schedule()
      return { success: true, markdown: translatedMarkdown }
    } catch (error) {
      const failure = error instanceof PipelineSourceChangedError
        ? { success: false as const, failureKind: 'source_changed' as const, error: error.message }
        : pipelineFailureFromError(error)
      const message = failure.error
      const saved = await this.jobStore.loadTranslationCheckpoint(id).catch(() => null)
      if (saved) await this.jobStore.saveTranslationCheckpoint(id, { ...saved, error: message }).catch(() => {})
      logger.error(
        'translation',
        `Errore traduzione ENG per lezione ${id}: ${message}`
      )

      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'error',
        message,
        percent: 0
      })
      return attemptSaved ? { ...failure, error: `${message} Tentativo inglese non validato conservato nella cartella locale markdown, nei file ${id}_en_tentativo.` } : failure
    }
  }

  async translateSelectedNotes(
    lectureIds: string[],
    jobId: string = randomUUID()
  ): Promise<BatchTranslationSummary> {
    const library = await this.repository.readLibrary()
    const summary: BatchTranslationSummary = {
      total: lectureIds.length,
      succeeded: 0,
      failed: 0,
      results: []
    }

    for (const id of lectureIds) {
      const lecture = library.lectures.find((item) => item.id === id)
      if (!lecture) {
        summary.failed++
        summary.results.push({
          id,
          courseCode: null,
          success: false,
          error: 'Lezione non trovata.'
        })
        continue
      }

      const res = await this.translateLectureNotes(id, jobId)
      if (res.success) {
        summary.succeeded++
        summary.results.push({
          id,
          courseCode: lecture.courseCode,
          title: lecture.title ?? undefined,
          success: true
        })
      } else {
        summary.failed++
        summary.results.push({
          id,
          courseCode: lecture.courseCode,
          title: lecture.title ?? undefined,
          success: false,
          error: res.error
        })
      }
    }

    return summary
  }

  async openLibraryFolder(): Promise<{
    success: boolean
    path: string
    error?: string
  }> {
    try {
      await this.storage.initialize()
      await this.repository.initialize()
      if (shell && typeof shell.openPath === 'function') {
        const error = await shell.openPath(this.rootDirectory)
        if (error) {
          console.error('shell.openPath error:', error)
          shell.showItemInFolder(path.join(this.rootDirectory, 'library.json'))
          return { success: false, path: this.rootDirectory, error }
        }
        return { success: true, path: this.rootDirectory }
      }
      return {
        success: false,
        path: this.rootDirectory,
        error: 'Interfaccia shell di sistema non disponibile.'
      }
    } catch (err) {
      const error =
        err instanceof Error
          ? err.message
          : 'Errore I/O durante apertura cartella'
      return { success: false, path: this.rootDirectory, error }
    }
  }

  private libraryScan: Promise<Lecture[]> | null = null
  scanAndSyncLibrary(): Promise<Lecture[]> {
    if (!this.libraryScan) this.libraryScan = this.scanAndSyncLibraryWork().finally(() => { this.libraryScan = null })
    return this.libraryScan
  }
  private async scanAndSyncLibraryWork(): Promise<Lecture[]> {
    return this.repository.runExclusive(async () => {
      this.repository.invalidateCache()
      await this.storage.initialize()
      const library = await this.repository.readLibrary()
      let changed = false
      const stagedMoves: Array<{ from: string; to: string }> = []
      try {
        // 1. Scansione file audio presenti nella cartella audio
        const audioFiles = await this.storage.listAudioFiles()
        for (const file of audioFiles) {
          const ext = path.extname(file).toLowerCase()
          if (!isKnownAudioExtension(file)) continue
          const fullAudioPath = path.join(this.storage.audioDirectory, file)
          const audioStats = await stat(fullAudioPath).catch(() => null)
          if (!audioStats?.isFile()) continue
          const existingLecture = library.lectures.find(l => l.audioFileName === file)
          const measuredDuration = existingLecture?.durationSeconds !== undefined
            ? existingLecture.durationSeconds
            : ext === AUDIO_EXTENSION
              ? await readMp3Duration(fullAudioPath).catch(() => null)
              : (await probeAudioFile(fullAudioPath).catch(() => ({ hasAudio: false, durationSeconds: null }))).durationSeconds

          if (
            existingLecture &&
            existingLecture.durationSeconds === undefined &&
            measuredDuration !== null
          ) {
            existingLecture.durationSeconds = measuredDuration
            changed = true
          }
          if (!existingLecture) {
            const parsed = parseFileName(file)
            const checksum = await fileChecksum(fullAudioPath)
            const id = randomUUID()
            const finalAudioName = `${id}${ext}`

            await rename(
              fullAudioPath,
              path.join(this.storage.audioDirectory, finalAudioName)
            )
            stagedMoves.push({
              from: fullAudioPath,
              to: path.join(this.storage.audioDirectory, finalAudioName)
            })

            let courseCode = parsed?.courseCode ?? null
            if (!courseCode && parsed?.recordedAt) {
              const durationSecs = measuredDuration ?? 0
              const match = await this.matchLectureToCourse(
                parsed.recordedAt,
                durationSecs
              )
              if (match && (match.isLaboratory || match.confidencePercentage >= 70)) {
                courseCode = match.matchedCourseCode
              }
            }

            const newLecture: Lecture = {
              id,
              courseCode,
              recordedAt: parsed?.recordedAt ?? null,
              sourceAudioFileName: file,
              sourceTranscriptFileName: null,
              audioFileName: finalAudioName,
              transcriptFileName: null,
              markdownFileName: null,
              markdownEnFileName: null,
              byteSize: audioStats.size,
              durationSeconds: measuredDuration ?? undefined,
              checksum,
              importedAt: new Date().toISOString(),
              status: 'audio-only',
              studyStatus: 'da-studiare'
            }
            await this.classifyLaboratory(newLecture)
            library.lectures.push(newLecture)
            changed = true
          }
        }

        // 2. Scansione file trascrizione .txt nella cartella transcripts
        const transcriptFiles = await this.storage.listTranscriptFiles()
        for (const lecture of library.lectures) {
          if (!lecture.transcriptFileName) {
            const idTxt = `${lecture.id}.txt`
            const baseAudioName = path.basename(
              lecture.sourceAudioFileName,
              path.extname(lecture.sourceAudioFileName)
            )
            const matchingTxt = transcriptFiles.find((f) => {
              const fLower = f.toLowerCase()
              return (
                f === idTxt || fLower === `${baseAudioName.toLowerCase()}.txt`
              )
            })

            if (matchingTxt) {
              const fullTxtPath = path.join(
                this.storage.transcriptDirectory,
                matchingTxt
              )
              const targetIdPath = path.join(
                this.storage.transcriptDirectory,
                idTxt
              )
              if (fullTxtPath !== targetIdPath) {
                try {
                  await rename(fullTxtPath, targetIdPath)
                } catch (error) {
                  if ((error as NodeJS.ErrnoException).code !== 'EXDEV')
                    throw error
                  await copyFile(fullTxtPath, targetIdPath)
                  if (
                    (await fileChecksum(fullTxtPath)) !==
                    (await fileChecksum(targetIdPath))
                  ) {
                    await unlink(targetIdPath).catch(() => {})
                    throw new Error(
                      `Copia della trascrizione ${matchingTxt} non verificata.`,
                      { cause: error }
                    )
                  }
                  await unlink(fullTxtPath)
                }
                stagedMoves.push({ from: fullTxtPath, to: targetIdPath })
              }
              lecture.transcriptFileName = idTxt
              lecture.sourceTranscriptFileName = matchingTxt
              lecture.status = 'transcript-available'
              changed = true
            }
          }

          // 3. Verifica esistenza file markdown ed estrazione titolo
          const idMd = `${lecture.id}.md`
          const mdStat = await stat(
            path.join(this.storage.markdownDirectory, idMd)
          ).catch(() => null)
          if (mdStat?.isFile()) {
            if (lecture.markdownFileName !== idMd) {
              lecture.markdownFileName = idMd
              changed = true
            }
            if (!lecture.title) {
              const mdContent = await this.storage.readMarkdown(idMd)
              if (mdContent) {
                const extracted = extractMarkdownTitle(mdContent)
                if (extracted) {
                  lecture.title = extracted
                  changed = true
                }
              }
            }
          }

          const audioExists = await stat(
            path.join(this.storage.audioDirectory, lecture.audioFileName)
          )
            .then((value) => value.isFile())
            .catch(() => false)
          if (lecture.missingAudio !== !audioExists) {
            lecture.missingAudio = !audioExists
            changed = true
          }
          if (lecture.transcriptFileName) {
            const exists = await stat(
              path.join(
                this.storage.transcriptDirectory,
                lecture.transcriptFileName
              )
            )
              .then((value) => value.isFile())
              .catch(() => false)
            if (!exists) {
              lecture.transcriptFileName = null
              lecture.sourceTranscriptFileName = null
              lecture.status = 'audio-only'
              changed = true
            }
          }
          if (lecture.markdownFileName && !mdStat?.isFile()) {
            lecture.markdownFileName = null
            lecture.markdownEnFileName = null
            changed = true
          }
        }

        for (const lecture of library.lectures) {
          if (await this.classifyLaboratory(lecture)) changed = true
        }
        if (changed) {
          await this.repository.writeLibrary(library)
          void this.warmUpSearchIndex()
        }

        return this.sortLectures(library.lectures)
      } catch (error) {
        for (const move of stagedMoves.reverse()) {
          await rename(move.to, move.from).catch(() => {})
        }
        throw error
      }
    })
  }

  async transcribeAudio(id: string, jobId: string = randomUUID(), signal?: AbortSignal): Promise<TranscribeAudioResult> {
    return this.runAiOperation(s => this.transcribeAudioWork(id, jobId, s), signal)
  }

  private async transcribeAudioWork(id: string, jobId: string, signal: AbortSignal): Promise<TranscribeAudioResult> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === id)
    if (!lecture) {
      return { success: false, failureKind: 'not_found', error: 'Lezione non trovata.' }
    }

    const audioPath = await this.storage.getAudioFilePath(lecture.audioFileName)
    if (!audioPath) {
      return { success: false, failureKind: 'input', error: 'File audio non trovato sul disco.' }
    }

    const audioChecksum = await fileChecksum(audioPath)
    const settings = await this.settingsService.getSettings()
    const managedKeys = await this.getManagedKeys()
    if (managedKeys.length === 0) {
      return {
        success: false,
        failureKind: 'authentication',
        error:
          'Nessuna chiave API Gemini configurata. Inseriscila nelle Impostazioni (⚙️).'
      }
    }

    const courseDef = lecture.courseCode ? settings.courses?.[lecture.courseCode] : undefined
    // Tutte le lezioni sono in inglese di default, salvo diversa impostazione del corso
    const courseLang: string = courseDef?.language || 'en'

    this.progressCallback?.({
      jobId,
      lectureId: id,
      phase: 'segmenting',
      message: 'Caricamento e trascrizione audio in corso…',
      percent: 5
    })

    try {
      const transcriptText = await this.geminiService.transcribeAudioFile({
        signal,
        keys: managedKeys,
        lectureId: id,
        audioFilePath: audioPath,
        language: courseLang || 'auto',
        onProgress: (message, percent, meta) => {
          logger.info('transcription', `[${id}] ${message} (${percent}%)`)
          this.progressCallback?.({
            jobId,
            lectureId: id,
            phase: 'transcribing',
            message,
            percent,
            ...(meta || {})
          })
        }
      })

      await this.repository.runExclusive(async () => {
        const latest = await this.repository.readLibrary()
        const current = latest.lectures.find((item) => item.id === id)
        if (
          !current ||
          JSON.stringify(current) !== JSON.stringify(lecture) ||
          (await fileChecksum(audioPath)) !== audioChecksum
        )
          throw new PipelineSourceChangedError(
            'La lezione è cambiata durante la trascrizione. Riprova.'
          )
        const transcriptFileName = `${id}.txt`
        await this.storage.writeTranscript(
          transcriptFileName,
          transcriptText
        )
        lecture.transcriptFileName = transcriptFileName
        lecture.sourceTranscriptFileName = 'Trascrizione Gemini AI'
        lecture.status = 'transcript-available'

        latest.lectures = latest.lectures.map((item) =>
          item.id === id ? lecture : item
        )
        await this.repository.writeLibrary(latest)

        this.searchIndex.indexDocument({
          id: lecture.id,
          courseCode: lecture.courseCode ?? '',
          recordedAt: lecture.recordedAt ?? '',
          markdownEnText:
            lecture.markdownEnFileName && lecture.markdownFileName
              ? ((await this.storage.readMarkdownEn(
                  lecture.markdownFileName
                )) ?? '')
              : '',
          sourceAudioFileName: lecture.sourceAudioFileName,
          sourceTranscriptFileName: lecture.sourceTranscriptFileName ?? '',
          transcriptText: transcriptText,
          markdownText: lecture.markdownFileName
              ? ((await this.storage.readMarkdown(
                  lecture.markdownFileName
                )) ?? '')
              : ''
        })
      })

      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'completed',
        message: 'Trascrizione audio completata e salvata!',
        percent: 100
      })
      logger.info('transcription', 'Trascrizione grezza salvata; audio originale conservato.', JSON.stringify({ lectureId: id, jobId }))
      return {
        success: true,
        transcript: transcriptText
      }
    } catch (error) {
      const failure = error instanceof PipelineSourceChangedError
        ? { success: false as const, failureKind: 'source_changed' as const, error: error.message }
        : pipelineFailureFromError(error)
      const message = failure.error
      logger.error(
        'transcription',
        `Errore trascrizione audio per lezione ${id}: ${message}`
      )

      this.progressCallback?.({
        jobId,
        lectureId: id,
        phase: 'error',
        message,
        percent: 0
      })
      return failure
    }
  }

  async importFiles(filePaths: string[], metadata?: Map<string, AudioImportMetadata>, queueAfterImport?: boolean): Promise<ImportSummary> {
    return this.repository.runExclusive(async () => {
      await this.storage.initialize()
      await this.repository.initialize()
      const library = await this.repository.readLibrary()
      const imported: Lecture[] = []
      const skipped: SkippedImport[] = []

      for (const sourcePath of filePaths) {
        const sourceFileName = path.basename(sourcePath)
        let copiedAudioFileName: string | null = null
        let copiedTranscriptFileName: string | null = null
        const ext = path.extname(sourcePath).toLowerCase()
        if (!isAudioCandidateFile(sourcePath)) {
          skipped.push({
            sourceFileName,
            reason: 'Formato audio non supportato.'
          })
          continue
        }

        try {
          let probedDuration: number | null = null
          if (!isKnownAudioExtension(sourcePath)) {
            const probe = await probeAudioFile(sourcePath).catch(() => ({ hasAudio: false, durationSeconds: null }))
            if (!probe.hasAudio) {
              skipped.push({
                sourceFileName,
                reason: 'Formato audio non supportato o nessuna traccia audio rilevata.'
              })
              continue
            }
            probedDuration = probe.durationSeconds
          }

          const checksum = await fileChecksum(sourcePath)
          if (
            library.lectures.some((lecture) => lecture.checksum === checksum)
          ) {
            skipped.push({
              sourceFileName,
              reason: 'Audio gia presente nell’archivio.'
            })
            continue
          }

          const fileStats = await stat(sourcePath)
          const id = randomUUID()
          const parsed = parseFileName(sourceFileName)
          const audioFileName = `${id}${ext}`
          await copyFile(
            sourcePath,
            path.join(this.storage.audioDirectory, audioFileName)
          )
          copiedAudioFileName = audioFileName
          const measuredDuration = ext === AUDIO_EXTENSION
            ? (await readMp3Duration(sourcePath).catch(() => null))
              ?? (await probeAudioFile(sourcePath).catch(() => ({ hasAudio: false, durationSeconds: null }))).durationSeconds
            : probedDuration ?? (await probeAudioFile(sourcePath).catch(() => ({ hasAudio: false, durationSeconds: null }))).durationSeconds

          const transcriptSourcePath = path.join(
            path.dirname(sourcePath),
            `${path.basename(sourcePath, path.extname(sourcePath))}.txt`
          )
          const transcriptFileName = await this.copyTranscriptIfPresent(
            id,
            transcriptSourcePath
          )
          copiedTranscriptFileName = transcriptFileName
          const chosen = metadata?.get(sourcePath)
          let courseCode = chosen ? chosen.courseCode : parsed?.courseCode ?? null
          if (!chosen && !courseCode && parsed?.recordedAt) {
            const durationSecs = measuredDuration ?? 0
            const match = await this.matchLectureToCourse(
              parsed.recordedAt,
              durationSecs
            )
            if (match && (match.isLaboratory || match.confidencePercentage >= 70)) {
              courseCode = match.matchedCourseCode
            }
          }

          const lecture: Lecture = {
            id,
            courseCode,
            recordedAt: chosen?.recordedAt ?? parsed?.recordedAt ?? null,
            sourceAudioFileName: sourceFileName,
            ...(chosen?.title?.trim() ? { title: chosen.title.trim() } : {}),
            sourceTranscriptFileName: transcriptFileName
              ? path.basename(transcriptSourcePath)
              : null,
            audioFileName,
            transcriptFileName,
            markdownFileName: null,
            markdownEnFileName: null,
            byteSize: fileStats.size,
            durationSeconds: measuredDuration ?? undefined,
            checksum,
            importedAt: new Date().toISOString(),
            status: transcriptFileName ? 'transcript-available' : 'audio-only',
            studyStatus: 'da-studiare'
          }
          await this.classifyLaboratory(lecture)
          library.lectures.push(lecture)
          imported.push(lecture)

          const transcriptContent = transcriptFileName
            ? ((await this.storage.readTranscript(transcriptFileName)) ?? '')
            : ''
          this.searchIndex.indexDocument({
            id: lecture.id,
            courseCode: lecture.courseCode ?? '',
            recordedAt: lecture.recordedAt ?? '',
            markdownEnText:
              lecture.markdownEnFileName && lecture.markdownFileName
                ? ((await this.storage.readMarkdownEn(
                    lecture.markdownFileName
                  )) ?? '')
                : '',
            sourceAudioFileName: lecture.sourceAudioFileName,
            sourceTranscriptFileName: lecture.sourceTranscriptFileName ?? '',
            transcriptText: transcriptContent,
            markdownText: ''
          })
        } catch (error) {
          if (copiedAudioFileName)
            await this.storage.deleteAudio(copiedAudioFileName)
          if (copiedTranscriptFileName)
            await this.storage.deleteTranscript(copiedTranscriptFileName)
          const pending = imported.find(
            (lecture) => lecture.audioFileName === copiedAudioFileName
          )
          if (pending) {
            library.lectures = library.lectures.filter(
              (lecture) => lecture.id !== pending.id
            )
            imported.splice(imported.indexOf(pending), 1)
            this.searchIndex.removeDocument(pending.id)
          }
          const reason =
            error instanceof Error
              ? error.message
              : 'Errore sconosciuto durante l’importazione.'
          skipped.push({ sourceFileName, reason })
        }
      }

      if (imported.length > 0) {
        try {
          await this.repository.writeLibrary(library)
        } catch (error) {
          for (const lecture of imported) {
            await this.storage.deleteAudio(lecture.audioFileName)
            if (lecture.transcriptFileName)
              await this.storage.deleteTranscript(lecture.transcriptFileName)
            this.searchIndex.removeDocument(lecture.id)
          }
          throw error
        }
        if (queueAfterImport === true || (queueAfterImport === undefined && this.enableAutoProcessOnImport)) {
          void this.queueAutomaticLectureProcessing(imported.map((l) => l.id), queueAfterImport === true)
        }
      }
      return { imported, skipped }
    })
  }

  private async copyTranscriptIfPresent(
    id: string,
    sourcePath: string
  ): Promise<string | null> {
    try {
      const sourceStats = await stat(sourcePath)
      if (!sourceStats.isFile()) return null
      const transcriptFileName = `${id}.txt`
      await this.storage.copyTranscript(sourcePath, transcriptFileName)
      return transcriptFileName
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }

  async getCourseStats(): Promise<CourseStats[]> {
    const [library, settings] = await Promise.all([
      this.repository.readLibrary(), this.settingsService.getSettings()
    ])
    const archived = new Set(settings.archivedCourseCodes || [])
    const statsMap = new Map<string, CourseStats>()

    for (const lecture of library.lectures) {
      if (lecture.courseCode && archived.has(lecture.courseCode)) continue
      const code = lecture.courseCode ?? 'NON ASSEGNATO'
      if (!statsMap.has(code)) {
        statsMap.set(code, {
          courseCode: code,
          totalLectures: 0,
          completedLectures: 0,
          inProgressLectures: 0,
          toStudyLectures: 0,
          totalAudioSeconds: 0,
          pipelineStatus: {
            audioOnly: 0,
            transcriptAvailable: 0,
            markdownReady: 0
          }
        })
      }

      const stats = statsMap.get(code)!
      stats.totalLectures++

      if (lecture.studyStatus === 'completata') stats.completedLectures++
      else if (lecture.studyStatus === 'in-corso') stats.inProgressLectures++
      else stats.toStudyLectures++

      stats.totalAudioSeconds += getLectureDurationSeconds(lecture)

      if (lecture.markdownFileName) {
        stats.pipelineStatus.markdownReady++
      } else if (lecture.status === 'transcript-available') {
        stats.pipelineStatus.transcriptAvailable++
      } else {
        stats.pipelineStatus.audioOnly++
      }
    }

    return Array.from(statsMap.values()).sort((a, b) =>
      a.courseCode.localeCompare(b.courseCode)
    )
  }

  async readCourseInfo(courseCode: string): Promise<string | null> {
    return this.storage.readCourseInfo(courseCode)
  }

  async writeCourseInfo(courseCode: string, content: string): Promise<void> {
    return this.storage.writeCourseInfo(courseCode, content)
  }

  async readStudySet(lectureId: string): Promise<LectureStudySet | null> {
    return this.storage.readStudySet(lectureId)
  }

  async generateStudySet(lectureId: string): Promise<GenerateStudySetResult> {
    const library = await this.repository.readLibrary()
    const lecture = library.lectures.find((item) => item.id === lectureId)
    if (!lecture) {
      return { success: false, error: 'Lezione non trovata.' }
    }

    const transcript = lecture.transcriptFileName
      ? await this.storage.readTranscript(lecture.transcriptFileName)
      : null
    const markdown = lecture.markdownFileName
      ? await this.storage.readMarkdown(lecture.markdownFileName)
      : null

    if (!transcript && !markdown) {
      return {
        success: false,
        error:
          'Per generare quiz e flashcard è necessaria la trascrizione o la dispensa della lezione.'
      }
    }

    const settings = await this.settingsService.getSettings()
    const keysToTry: string[] = []
    if (settings.apiKeys && settings.apiKeys.length > 0) {
      const startIdx =
        settings.activeKeyIndex >= 0 &&
        settings.activeKeyIndex < settings.apiKeys.length
          ? settings.activeKeyIndex
          : 0
      for (let i = 0; i < settings.apiKeys.length; i++) {
        const idx = (startIdx + i) % settings.apiKeys.length
        keysToTry.push(settings.apiKeys[idx])
      }
    } else if (settings.apiKey) {
      keysToTry.push(settings.apiKey)
    }

    if (keysToTry.length === 0) {
      return {
        success: false,
        error:
          'Nessuna chiave API Gemini configurata. Inseriscila nelle Impostazioni (⚙️).'
      }
    }

    let lastError: string | null = null

    for (let i = 0; i < keysToTry.length; i++) {
      const currentKey = keysToTry[i]
      try {
        const managedKeys = await this.getManagedKeys()
        const studySet = await this.geminiService.generateStudySet({
          apiKey: currentKey,
          keys: managedKeys,
          model: settings.model,
          transcript,
          markdown,
          courseCode: lecture.courseCode,
          lectureId
        })

        await this.repository.runExclusive(async () => {
          const latest = await this.repository.readLibrary()
          const current = latest.lectures.find((item) => item.id === lectureId)
          if (!current)
            throw new Error('Lezione eliminata durante la generazione.')
          const currentTranscript = current.transcriptFileName
            ? await this.storage.readTranscript(current.transcriptFileName)
            : null
          const currentMarkdown = current.markdownFileName
            ? await this.storage.readMarkdown(current.markdownFileName)
            : null
          if (currentTranscript !== transcript || currentMarkdown !== markdown)
            throw new Error(
              'La fonte è cambiata durante la generazione. Riprova.'
            )
          await this.storage.writeStudySet(lectureId, studySet)
        })

        if (
          settings.apiKeys.length > 1 &&
          settings.apiKeys.indexOf(currentKey) !== settings.activeKeyIndex
        ) {
          await this.settingsService.saveSettings({
            activeKeyIndex: settings.apiKeys.indexOf(currentKey)
          })
        }

        return { success: true, studySet }
      } catch (error) {
        lastError =
          error instanceof Error
            ? error.message
            : 'Errore durante la generazione del set di studio.'
        logger.error(
          'study-set',
          `Errore generazione study set per lezione ${lectureId}: ${lastError}`,
          error instanceof Error ? error.stack : undefined
        )
        const isRotatableError = isRetryableApiError(lastError)
        if (
          isRotatableError &&
          settings.autoRotateOnQuota &&
          i < keysToTry.length - 1
        ) {
          continue
        }
        break
      }
    }

    return {
      success: false,
      error: lastError ?? 'Errore imprevisto durante la generazione.'
    }
  }

  async loadQnaThreads(lectureId: string): Promise<QnaThread[]> {
    const data = await this.storage.readQnaThreads(`${lectureId}.json`)
    if (!data) return []
    try {
      const threads: unknown = JSON.parse(data)
      validateQnaThreads(threads)
      return threads
    } catch {
      return []
    }
  }

  async saveQnaThreads(lectureId: string, threads: unknown): Promise<void> {
    validateQnaThreads(threads)
    const previous = await this.loadQnaThreads(lectureId)
    await this.storage.writeQnaThreads(
      `${lectureId}.json`,
      JSON.stringify(threads, null, 2)
    )
    for (const removed of previous.filter(old => !threads.some(thread => thread.id === old.id))) await this.qnaImages.removeThread(lectureId, removed.id)
  }

  async saveQnaImage(lectureId: string, threadId: string, input: unknown) {
    if (typeof lectureId !== 'string' || typeof threadId !== 'string' || !/^[\w-]{1,160}$/.test(lectureId) || !/^[\w-]{1,160}$/.test(threadId)) throw new Error('Conversazione non valida.')
    const threads = await this.loadQnaThreads(lectureId)
    if (!threads.some(thread => thread.id === threadId)) throw new Error('Conversazione non disponibile: apri una domanda prima di allegare slide.')
    return this.qnaImages.put(lectureId, threadId, input)
  }

  private qnaStreamCallback?: (data: {
    threadId: string
    chunk: string
    reset?: boolean
  }) => void
  private qnaStatusCallback?: (data: QnaStatusUpdate) => void

  setQnaStreamCallback(
    callback: (data: { threadId: string; chunk: string; reset?: boolean }) => void
  ): void {
    this.qnaStreamCallback = callback
  }

  setQnaStatusCallback(callback: (data: QnaStatusUpdate) => void): void {
    this.qnaStatusCallback = callback
  }

  async courseRagSources(course: string): Promise<{ sources: IndexedCourseSource[]; missingTranscripts: number }> {
    const library = await this.repository.readLibrary()
    const lectures = library.lectures.filter(lecture => lecture.courseCode === course)
    const theoryOrder = new Map(this.sortLectures(lectures).filter(lecture => !lecture.isLaboratory).map((lecture, index) => [lecture.id, index + 1]))
    const sources: IndexedCourseSource[] = []
    let missingTranscripts = 0
    for (const lecture of lectures) {
      for (const kind of ['transcript', 'notes'] as const) {
        let text: string | null = null
        try { text = kind === 'transcript' ? await this.readTranscript(lecture.id) : await this.readMarkdown(lecture.id) } catch { /* Coverage is exposed explicitly. */ }
        if (!text?.trim()) { if (kind === 'transcript') missingTranscripts++; continue }
        const source = splitCourseSource({ id: ragHash(`${kind}:${lecture.id}`), title: `${lecture.title || lecture.sourceAudioFileName} · ${kind === 'transcript' ? 'Trascrizione grezza' : 'Dispensa AI'}`,
          kind, provenance: kind === 'notes' ? 'ai-derived' : 'original', derivedFrom: kind === 'notes' ? [ragHash(`transcript:${lecture.id}`)] : undefined,
          version: ragHash(text), status: 'ready', lectureId: lecture.id, lectureOrdinal: theoryOrder.get(lecture.id), recordedDate: lecture.recordedAt?.slice(0, 10) }, [{ text }])
        if (kind === 'transcript') source.rawText = text
        sources.push(source)
      }
    }
    const definition = (await this.getCourses()).find(item => item.code === course)
    let information: string | null = null
    try { information = await this.readCourseInfo(course) } catch { /* The original lessons remain searchable. */ }
    for (const [name, text] of [['Configurazione e calendario del corso', definition ? JSON.stringify(definition) : ''], ['Informazioni corso (sintesi generata)', information ?? '']]) {
      if (text) sources.push(splitCourseSource({ id: ragHash(`${course}:${name}`), title: name, kind: 'course', provenance: name.includes('sintesi') ? 'ai-derived' : 'metadata', version: ragHash(text), status: 'ready' }, [{ text }]))
    }
    return { sources, missingTranscripts }
  }

  async prepareQnaRequest(lectureId: string, thread: QnaThread, options: Omit<QnaRequest, 'systemInstruction' | 'question' | 'attachmentIds' | 'attachmentPages'>): Promise<QnaRequest> {
    validateQnaThread(thread)
    if (!options || ['useFullContext', 'includeOtherQna', 'searchOnline', 'thinkDeeper'].some(key => typeof options[key as keyof typeof options] !== 'boolean') || !['brief', 'medium', 'long'].includes(options.responseLength)) throw new Error('Opzioni Q&A non valide.')
    const lecture = (await this.repository.readLibrary()).lectures.find(item => item.id === lectureId)
    if (!lecture) throw new Error('Lezione non disponibile.')
    const images = await this.qnaImages.forRequest(thread.attachmentIds, lectureId, thread.id)
    const prompt = buildQnaPrompt({ ...options, thread, courseCode: lecture.courseCode, lectureTitle: lecture.title,
      fullLectureText: options.useFullContext ? await this.readMarkdown(lectureId) ?? undefined : undefined,
      otherQnaContext: options.includeOtherQna ? relatedQnaContext(thread, await this.loadQnaThreads(lectureId)) : undefined })
    if (prompt.systemInstruction.length > 2_000_000) throw new Error('Contesto Q&A troppo grande.')
    return { ...prompt, ...options, attachmentIds: [...(thread.attachmentIds ?? [])], attachmentPages: images.map(image => image.page) }
  }

  async generateQnaResponse(lectureId: string, thread: unknown, useFullContext: unknown, includeOtherQna: unknown = false,
    responseLength: unknown = 'brief', searchOnline: unknown = false, thinkDeeper: unknown = false
  ): Promise<{ success: boolean; text?: string; error?: string; model?: string; thinking?: 'HIGH' | 'predefinito' }> {
    return this.runAiOperation(signal => this.generateQnaResponseWork(lectureId, thread, useFullContext, includeOtherQna, responseLength, searchOnline, thinkDeeper, signal), undefined, true)
  }

  private async generateQnaResponseWork(
    lectureId: string,
    thread: unknown,
    useFullContext: unknown,
    includeOtherQna: unknown = false,
    responseLength: unknown = 'brief',
    searchOnline: unknown = false,
    thinkDeeper: unknown = false,
    signal?: AbortSignal
  ): Promise<{ success: boolean; text?: string; error?: string; model?: string; thinking?: 'HIGH' | 'predefinito' }> {
    let fullResponse = ''
    try {
      validateQnaThread(thread)
      if (typeof searchOnline !== 'boolean') throw new Error('Opzione ricerca online non valida.')
      if (typeof thinkDeeper !== 'boolean') throw new Error('Opzione ragionamento Q&A non valida.')
      if (responseLength !== 'brief' && responseLength !== 'medium' && responseLength !== 'long') throw new Error('Lunghezza Q&A non valida.')
      if (typeof useFullContext !== 'boolean' || typeof includeOtherQna !== 'boolean') {
        throw new Error('Opzione del contesto Q&A non valida.')
      }
      const snapshot = thread.messages.filter(message => message.role === 'user').at(-1)?.request
      const images = await this.qnaImages.forRequest(snapshot?.attachmentIds ?? thread.attachmentIds, lectureId, thread.id)
      const settings = await this.getSettings()
      const allManagedKeys = await this.getManagedKeys()
      const managedKeys = settings.autoRotateOnQuota
        ? allManagedKeys
        : allManagedKeys.slice(0, 1)

      if (managedKeys.length === 0) {
        return {
          success: false,
          error: 'Nessuna chiave API Gemini configurata.'
        }
      }

      const library = await this.repository.readLibrary()
      const lecture = library.lectures.find((l) => l.id === lectureId)

      let fullLectureText: string | undefined = undefined
      if (!snapshot && useFullContext && lecture) {
        const markdown = await this.readMarkdown(lectureId)
        fullLectureText = markdown ?? undefined
      }

      const otherQnaContext = !snapshot && includeOtherQna ? relatedQnaContext(thread, await this.loadQnaThreads(lectureId)) : undefined

      const totalKeysCount =
        settings.apiKeys && settings.apiKeys.length > 0
          ? settings.apiKeys.length
          : 1
      const attemptState: { current: RequestAttemptInfo | null } = {
        current: null
      }

      const qnaPrimaryModel = getQnaModelFallbackChain(settings.model, thinkDeeper).preferred
      logger.info(
        'qna',
        `Avvio richiesta QnA con modello ${qnaPrimaryModel}; ragionamento ${thinkDeeper ? 'HIGH' : 'standard'}; ${images.length} slide allegate; ricerca online ${searchOnline ? 'richiesta' : 'disattivata'}.`
      )

      if (Buffer.byteLength(JSON.stringify({ prompt: snapshot ?? buildQnaPrompt({ thread, fullLectureText, otherQnaContext, courseCode: lecture?.courseCode, lectureTitle: lecture?.title, responseLength, searchOnline }), images }), 'utf8') > 18_000_000) throw new Error('Contesto troppo grande: riduci le slide o disattiva il contesto completo.')

      const stream = this.geminiService.generateQnaResponse({
        signal,
        prompt: snapshot,
        keys: managedKeys,
        model: settings.model,
        courseCode: lecture?.courseCode || null,
        lectureTitle: lecture?.title || null,
        thread,
        fullLectureText,
        otherQnaContext,
        responseLength,
        searchOnline,
        thinkDeeper,
        images,
        onReset: () => {
          fullResponse = ''
          this.qnaStreamCallback?.({ threadId: thread.id, chunk: '', reset: true })
        },
        onAttempt: (info) => {
          const previous = attemptState.current
          attemptState.current = info
          const configuredIndexMatch = /^key-(\d+)$/.exec(info.keyId || '')
          const configuredIndex = configuredIndexMatch
            ? Number(configuredIndexMatch[1])
            : info.keyIndex
          const phase =
            info.model !== qnaPrimaryModel
              ? 'fallback_model'
              : previous && previous.keyAlias !== info.keyAlias
                ? 'rotating_key'
                : 'connecting'
          const message =
            phase === 'fallback_model'
              ? `Passaggio al modello ${info.model} con ${info.keyAlias}...`
              : phase === 'rotating_key'
                ? `Rotazione a ${info.keyAlias}/${totalKeysCount}...`
                : `Connessione a ${info.model} (${info.keyAlias}/${totalKeysCount})...`
          this.qnaStatusCallback?.({
            threadId: thread.id,
            phase,
            message,
            model: info.model,
            keyIndex: configuredIndex,
            totalKeys: totalKeysCount,
            attempt: info.attempt
          })
        },
        onRetry: (attempt, delayMs, reason) => {
          this.qnaStatusCallback?.({ threadId: thread.id, phase: 'connecting', message: `${reason}. Recupero ${attempt} tra ${Math.ceil(delayMs / 1000)} s…`, model: attemptState.current?.model || qnaPrimaryModel })
          logger.warn(
            'qna',
            `Retry QnA #${attempt} tra ${Math.round(delayMs / 1000)}s: ${reason}`
          )
        }
      })

      let firstChunkReceived = false
      for await (const chunk of stream) {
        if (!firstChunkReceived) {
          firstChunkReceived = true
          const activeAttempt = attemptState.current
          this.qnaStatusCallback?.({
            threadId: thread.id,
            phase: 'streaming',
            message: `⚡ Risposta in arrivo da ${activeAttempt?.model || settings.model}...`,
            model: activeAttempt?.model || settings.model,
            keyIndex: activeAttempt?.keyIndex,
            totalKeys: totalKeysCount
          })
        }
        fullResponse += chunk
        this.qnaStreamCallback?.({ threadId: thread.id, chunk })
      }

      const completedAttempt = attemptState.current
      const successfulKeyIndexMatch = /^key-(\d+)$/.exec(completedAttempt?.keyId || '')
      const successfulKeyIndex = successfulKeyIndexMatch
        ? Number(successfulKeyIndexMatch[1])
        : settings.activeKeyIndex
      if (
        settings.apiKeys.length > 1 &&
        successfulKeyIndex !== settings.activeKeyIndex
      ) {
        await this.settingsService.saveSettings({
          activeKeyIndex: successfulKeyIndex
        })
      }

      logger.info(
        'qna',
        `Risposta QnA completata con successo tramite ${completedAttempt?.model || settings.model} e ${completedAttempt?.keyAlias || 'chiave configurata'}`
      )
      this.qnaStatusCallback?.({
        threadId: thread.id,
        phase: 'completed',
        message: `Risposta completata con ${completedAttempt?.model || settings.model}`,
        model: completedAttempt?.model || settings.model,
        keyIndex: successfulKeyIndex,
        totalKeys: totalKeysCount
      })
      const usedModel = completedAttempt?.model || qnaPrimaryModel
      return { success: true, text: fullResponse, model: usedModel, thinking: qnaThinkingLabel(usedModel, thinkDeeper) }
    } catch (err: unknown) {
      if (signal?.aborted && fullResponse.trim()) return { success: true, text: fullResponse + '\n\n_Risposta interrotta per aggiornamento._' }
      const message = errorMessage(err, 'Errore imprevisto')
      logger.error(
        'qna',
        `Errore generazione QnA: ${message}`,
        errorStack(err)
      )
      if (isRecord(thread) && typeof thread.id === 'string') {
        this.qnaStatusCallback?.({
          threadId: thread.id,
          phase: 'error',
          message: `Errore: ${message}`,
          model: (await this.getSettings()).model
        })
      }
      return { success: false, error: message }
    }
  }

  private async recordRepetitionStudy(id: string, createdAt: string, seconds: number, recorded = false): Promise<void> {
    const credits = repetitionRecordingCredits(id, createdAt, seconds).map(s => ({ ...s, provenance: 'repetition-audio' as const, timingQuality: recorded ? 'observed' as const : 'estimated' as const }))
    await this.repository.runExclusive(async () => {
      const sessions = await this.storage.readStudySessions()
      if (sessions.some(session => session.id === `repetition-audio:${id}` || session.id.startsWith(`repetition-audio:${id}:`))) return
      sessions.push(...credits)
      await this.storage.writeStudySessions(sessions)
    })
  }

  async creditRepetitionReading(id: string, courseCode: string | null): Promise<void> {
    const info = await this.repetition.studyInfo(id)
    if (!info.eligible || !info.completed) return
    if (courseCode !== null && (typeof courseCode !== 'string' || !(await this.getCourses()).some(course => course.code === courseCode))) throw new Error('Corso non valido.')
    await this.repository.runExclusive(async () => {
      const sessions = await this.storage.readStudySessions()
      const readingId = `repetition-reading:${id}`
      if (sessions.some(session => session.id === readingId)) return
      const now = new Date()
      const recordings = sessions.filter(session => session.id === `repetition-audio:${id}` || session.id.startsWith(`repetition-audio:${id}:`))
      for (const recording of recordings) recording.courseCode = courseCode
      sessions.push({ id: readingId, lectureId: null, courseCode, startTime: now.toISOString(), endTime: now.toISOString(), durationSeconds: 900, mode: 'manual', provenance: 'repetition-reading-estimated', timingQuality: 'unlocated', date: formatLocalCalendarDate(now) })
      await this.storage.writeStudySessions(sessions)
    })
  }

  async saveStudyObservations(batch: StudyBatch) {
    return this.repository.runExclusive(async () => {
      await this.studyHistory.recover()
      return this.studyHistory.ingest(batch)
    })
  }

  noteStudySystem(reason: 'suspended' | 'locked', active: boolean) {
    return this.repository.runExclusive(() => this.studyHistory.noteSystem(reason,active))
  }

  async recordStudyPrediction(request: StudyPredictionRequest) {
    return this.repository.runExclusive(async () => {
      await this.studyHistory.recover()
      return this.studyHistory.recordPrediction(request)
    })
  }

  async resetStudyForecast(lectureId: string, sessionId?: string) {
    return this.repository.runExclusive(() => this.studyHistory.reset(lectureId, sessionId))
  }

  async getStudyDay(date: string, filter?: StudyDayFilter) {
    return this.repository.runExclusive(async () => {
      await this.studyHistory.recover()
      const [sessions, library, settings] = await Promise.all([this.storage.readStudySessions(), this.repository.readLibrary(), this.settingsService.getSettings()])
      return this.studyHistory.getDay(date, sessions, Object.fromEntries(library.lectures.map(l => [l.id, l.courseCode])), settings.archivedCourseCodes ?? [], filter)
    })
  }

  async saveStudySession(session: unknown): Promise<void> {
    validateStudySession(session)
    return this.repository.runExclusive(async () => {
      const sessions = await this.storage.readStudySessions()
      const existingIdx = sessions.findIndex((s) => s.id === session.id)
      if (existingIdx >= 0) {
        if (JSON.stringify(sessions[existingIdx]) === JSON.stringify(session)) return
        const previous = sessions[existingIdx]
        if (previous.lectureId !== session.lectureId || previous.courseCode !== session.courseCode) throw new Error('La sessione appartiene a un altro contesto di studio.')
        sessions[existingIdx] = { ...session, durationSeconds: Math.max(previous.durationSeconds, session.durationSeconds), corrections: previous.corrections }
      } else {
        sessions.push({ ...session, corrections: undefined })
      }
      await this.storage.writeStudySessions(sessions)
    })
  }

  async addManualStudyTime(
    courseCode: unknown,
    minutes: unknown,
    date?: unknown,
    time?: unknown
  ): Promise<void> {
    if (
      typeof courseCode !== 'string' ||
      courseCode.length > 120 ||
      typeof minutes !== 'number' ||
      !Number.isFinite(minutes) ||
      minutes > 30 * 24 * 60 ||
      (date !== undefined && typeof date !== 'string')
    ) {
      throw new Error('Tempo di studio manuale non valido.')
    }
    const durationSeconds = Math.max(0, Math.round(minutes * 60))
    if (durationSeconds <= 0) return
    const now = new Date()
    const sessionDate = date || formatLocalCalendarDate(now)
    if (!parseLocalCalendarDate(sessionDate))
      throw new Error('Data della sessione non valida.')
    if (time !== undefined && (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) throw new Error('Orario dello studio non valido.')
    if (typeof time === 'string') {
      const start = new Date(`${sessionDate}T${time}:00`)
      if (!Number.isFinite(start.getTime()) || `${String(start.getHours()).padStart(2,'0')}:${String(start.getMinutes()).padStart(2,'0')}` !== time) throw new Error('Orario locale non disponibile.')
      const id = randomUUID(), zone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const pieces = splitStudyInterval(start.getTime(), start.getTime() + durationSeconds * 1000, durationSeconds, zone)
      return this.repository.runExclusive(async () => {
        const sessions = await this.storage.readStudySessions()
        sessions.push(...pieces.map(p => ({ id: `${id}:${p.date}`, lectureId: null, courseCode: courseCode.trim() || null,
          startTime: new Date(p.start).toISOString(), endTime: new Date(p.end).toISOString(), date: p.date,
          durationSeconds: p.seconds, mode: 'manual' as const, provenance: 'manual' as const, timingQuality: 'declared' as const })))
        await this.storage.writeStudySessions(sessions)
      })
    }
    const session: StudySession = {
      id: randomUUID(),
      lectureId: null,
      courseCode: courseCode ? courseCode.trim() : null,
      startTime: now.toISOString(),
      endTime: now.toISOString(),
      durationSeconds,
      mode: 'manual', provenance: 'manual', timingQuality: 'unlocated',
      date: sessionDate
    }
    await this.saveStudySession(session)
  }

  async getStudyTimeRemovalTargets() {
    return this.repository.runExclusive(async () => {
      const sessions = await this.storage.readStudySessions()
      const library = await this.repository.readLibrary()
      return studyTimeRemovalTargets(sessions, library.lectures, formatLocalCalendarDate())
    })
  }

  async removeStudyTime(targetId: unknown, minutes: unknown): Promise<void> {
    if (typeof targetId !== 'string' || targetId.length > 250 || typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > 43200) throw new Error('Rettifica del tempo non valida.')
    return this.repository.runExclusive(async () => {
      const sessions = await this.storage.readStudySessions()
      const library = await this.repository.readLibrary()
      const today = formatLocalCalendarDate()
      const target = studyTimeRemovalTargets(sessions, library.lectures, today).find(item => item.id === targetId)
      if (!target) throw new Error('La destinazione non è più disponibile. Riapri Togli tempo.')
      const updated = removeStudySeconds(sessions, target.id, minutes * 60, today, new Date().toISOString())
      const affected = sessions.filter((session, index) => JSON.stringify(session.corrections) !== JSON.stringify(updated[index].corrections)).flatMap(s => s.observationSessionId ? [s.observationSessionId] : [])
      if (affected.length) await this.studyHistory.invalidateSessions(affected)
      await this.storage.writeStudySessions(updated)
    })
  }

  async getLectureStudySeconds(lectureId: unknown, excludedSessionId: unknown): Promise<number> {
    if (typeof lectureId !== 'string' || !lectureId.trim() || lectureId.length > 200 ||
        typeof excludedSessionId !== 'string' || !excludedSessionId.trim() || excludedSessionId.length > 200) {
      throw new Error('Identificativo di studio non valido.')
    }
    return this.repository.runExclusive(async () => {
      const sessions = await this.storage.readStudySessions()
      return sessions.reduce((total, session) => total + (
        session.lectureId === lectureId && session.id !== excludedSessionId && session.observationSessionId !== excludedSessionId ? effectiveStudySeconds(session) : 0
      ), 0)
    })
  }

  async getStudyAnalytics(): Promise<StudyAnalytics> {
    const todayStr = formatLocalCalendarDate()
    const version = this.statsMutationVersion
    if (
      this.analyticsCache &&
      this.analyticsCache.day === todayStr &&
      this.analyticsCache.version === version
    ) {
      return this.analyticsCache.value
    }
    if (this.analyticsRefreshInFlight && this.analyticsRefreshVersion === version) {
      return this.analyticsRefreshInFlight
    }
    const work = this.computeStudyAnalytics(todayStr).then((value) => {
      if (this.statsMutationVersion === version) {
        this.analyticsCache = { value, day: todayStr, version }
      }
      return value
    })
    this.analyticsRefreshInFlight = work
    this.analyticsRefreshVersion = version
    try {
      return await work
    } finally {
      if (this.analyticsRefreshInFlight === work) {
        this.analyticsRefreshInFlight = null
      }
    }
  }

  private async computeStudyAnalytics(todayStr: string): Promise<StudyAnalytics> {
    const [sessions, library, settings] = await Promise.all([
      this.storage.readStudySessions(), this.repository.readLibrary(), this.settingsService.getSettings()
    ])
    const archived = new Set(settings.archivedCourseCodes || [])
    const lectures = new Map(library.lectures.map(lecture => [lecture.id, lecture]))
    const lectureSeconds = new Map<string, number>()
    const totalsByDate = new Map<string, number>()
    const coursesByDate = new Map<string, Record<string, number>>()
    const courseTotals: Record<string, number> = {}
    let totalSemesterSeconds = 0
    const emptySources = () => ({
      focusObserved: 0,
      externalDeclared: 0,
      manualDeclared: 0,
      repetitionAudio: 0,
      repetitionEstimated: 0,
      legacyUnlocated: 0
    })
    const todaySources = emptySources()
    const semesterSources = emptySources()
    const addSourceSeconds = (bucket: ReturnType<typeof emptySources>, session: StudySession, seconds: number) => {
      if (seconds <= 0) return
      const credit = studyCredit(session)
      if (credit.provenance === 'focus-observed') bucket.focusObserved += seconds
      else if (credit.provenance === 'manual') {
        if (session.id.startsWith('external-study:')) bucket.externalDeclared += seconds
        else bucket.manualDeclared += seconds
      } else if (credit.provenance === 'repetition-audio') bucket.repetitionAudio += seconds
      else if (credit.provenance === 'repetition-reading-estimated') bucket.repetitionEstimated += seconds
      else bucket.legacyUnlocated += seconds
    }
    for (const original of sessions) {
      const s = { ...original, durationSeconds: effectiveStudySeconds(original) }
      const lecture = s.lectureId ? lectures.get(s.lectureId) : undefined
      const code = lecture ? lecture.courseCode : s.courseCode
      if (code && archived.has(code)) continue
      const course = code || 'Senza corso'
      if (lecture && s.durationSeconds > 0) {
        lectureSeconds.set(lecture.id, (lectureSeconds.get(lecture.id) || 0) + s.durationSeconds)
      }
      totalSemesterSeconds += s.durationSeconds
      addSourceSeconds(semesterSources, original, s.durationSeconds)
      if (s.date === todayStr) addSourceSeconds(todaySources, original, s.durationSeconds)
      totalsByDate.set(s.date, (totalsByDate.get(s.date) || 0) + s.durationSeconds)
      const dayCourses = coursesByDate.get(s.date) || {}
      dayCourses[course] = (dayCourses[course] || 0) + s.durationSeconds
      coursesByDate.set(s.date, dayCourses)
      courseTotals[course] = (courseTotals[course] || 0) + s.durationSeconds
    }
    const todaySeconds = totalsByDate.get(todayStr) || 0
    const todayByCourse = coursesByDate.get(todayStr) || {}

    const weekDays: DailyStudySummary[] = []
    let weekTotal = 0
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = formatLocalCalendarDate(d)
      const dayName = d.toLocaleDateString('it-IT', { weekday: 'short' })
      const dayNumber = d.getDate()
      const dayLabel = `${dayName.charAt(0).toUpperCase() + dayName.slice(1, 3)} ${dayNumber}`
      const daySecs = totalsByDate.get(dateStr) || 0
      weekTotal += daySecs
      weekDays.push({
        date: dateStr,
        dayLabel,
        totalSeconds: daySecs,
        byCourse: coursesByDate.get(dateStr) || {}
      })
    }
    const weekAvgDailySeconds = Math.round(weekTotal / 7)

    let monthTotal = 0
    for (let i = 29; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const dateStr = formatLocalCalendarDate(d)
      monthTotal += totalsByDate.get(dateStr) || 0
    }
    const monthAvgDailySeconds = Math.round(monthTotal / 30)

    const { currentStreakDays, records } = studyRecords(totalsByDate, todayStr)
    const longestFocusSeconds = await this.studyHistory.concentrationRecord(sessions,
      Object.fromEntries(library.lectures.map(lecture => [lecture.id, lecture.courseCode])), [...archived], todayStr)

    const courseBreakdown: CourseStudyBreakdown[] = Object.entries(courseTotals)
      .map(([courseCode, totalSeconds]) => ({
        courseCode,
        totalSeconds,
        percentage:
          totalSemesterSeconds > 0
            ? Math.round((totalSeconds / totalSemesterSeconds) * 100)
            : 0
      }))
      .sort((a, b) => b.totalSeconds - a.totalSeconds)

    const averages = new Map<string, { seconds: number; count: number }>()
    for (const lecture of library.lectures) {
      if (lecture.courseCode && archived.has(lecture.courseCode)) continue
      const code = lecture.courseCode ?? 'NON ASSEGNATO'
      const average = averages.get(code) || { seconds: 0, count: 0 }
      const seconds = lectureSeconds.get(lecture.id) || 0
      if (lecture.studyStatus === 'completata' && seconds > 0) {
        average.seconds += seconds
        average.count++
      }
      averages.set(code, average)
    }
    const courseLectureAverages = [...averages].map(([courseCode, average]) => ({
      courseCode, timedCompletedLectures: average.count,
      averageStudySeconds: average.count > 0 ? Math.round(average.seconds / average.count) : null
    })).sort((a, b) => a.courseCode.localeCompare(b.courseCode))

    const courseDates = new Map<string, Array<{ date: string; totalSeconds: number }>>()
    for (const [date, byCourse] of coursesByDate) {
      for (const [courseCode, seconds] of Object.entries(byCourse)) {
        if (seconds <= 0) continue
        const entries = courseDates.get(courseCode) ?? []
        entries.push({ date, totalSeconds: seconds })
        courseDates.set(courseCode, entries)
      }
    }
    const dailyCourseHistory: Record<string, Array<{ date: string; totalSeconds: number }>> = {}
    for (const [courseCode, entries] of courseDates) {
      dailyCourseHistory[courseCode] = entries.sort((a, b) => a.date.localeCompare(b.date))
    }

    return {
      courseLectureAverages,
      sourceBreakdown: {
        today: todaySources,
        semester: semesterSources
      },
      todaySeconds,
      todayByCourse,
      weekDays,
      dailyHistory: [...totalsByDate].map(([date, totalSeconds]) => ({ date, totalSeconds })).sort((a, b) => a.date.localeCompare(b.date)),
      dailyCourseHistory,
      weekAvgDailySeconds,
      monthAvgDailySeconds,
      totalSemesterSeconds,
      currentStreakDays,
      records: { ...records, longestFocusSeconds },
      courseBreakdown
    }
  }

  async getCourses(): Promise<CourseDefinition[]> {
    const settings = await this.settingsService.getSettings()
    const coursesMap = settings.courses || {}
    const list = Object.values(coursesMap).filter((c): c is CourseDefinition =>
      Boolean(c && c.code)
    )
    return list.map(course => ({ ...course, publishToGithub: course.publishToGithub ?? (settings.legacyPublishingCourseCodes?.includes(course.code) ?? true) })).sort((a, b) => a.code.localeCompare(b.code))
  }

  async getArchivedCourseCodes(): Promise<string[]> {
    return (await this.settingsService.getSettings()).archivedCourseCodes || []
  }

  async setCourseArchived(code: unknown, archived: unknown): Promise<string[]> {
    if (typeof code !== 'string' || !code.trim() || code.length > 120 ||
      typeof archived !== 'boolean') {
      throw new Error('Stato di archiviazione del corso non valido.')
    }
    const trimmed = code.trim()
    return this.repository.runExclusive(async () => {
      const settings = await this.settingsService.getSettings()
      const library = await this.repository.readLibrary()
      if (archived && !settings.courses?.[trimmed] &&
        !library.lectures.some(lecture => lecture.courseCode === trimmed)) {
        throw new Error('Corso non trovato.')
      }
      return this.settingsService.setCourseArchived(trimmed, archived)
    })
  }

  async saveCourse(course: unknown, oldCode?: unknown): Promise<void> {
    validateCourse(course)
    if (oldCode !== undefined && typeof oldCode !== 'string') {
      throw new Error('Codice del corso precedente non valido.')
    }
    const code = course.code.trim()
    if (!code) throw new Error('Il codice del corso è obbligatorio.')

    if (oldCode && oldCode.trim() !== code) {
      await this.renameCourse(oldCode, code)
    }

    const settings = await this.settingsService.getSettings()
    const courses = { ...(settings.courses || {}) }
    const cfu =
      typeof course.cfu === 'number' && !isNaN(course.cfu)
        ? Math.max(0, course.cfu)
        : 6
    const lectureHours = course.lectureHours || cfu * 7
    const individualStudyHours = course.individualStudyHours || cfu * 18
    const totalHours = cfu * 25

    courses[code] = {
      ...course,
      publishToGithub: course.publishToGithub ?? courses[code]?.publishToGithub ?? (settings.legacyPublishingCourseCodes?.includes(code) ?? false),
      code,
      cfu,
      lectureHours,
      individualStudyHours,
      totalHours,
      schedule: Array.isArray(course.schedule) ? course.schedule : []
    }

    await this.settingsService.saveSettings({ courses })
    await this.applyScheduledLaboratories()
  }

  async deleteCourse(
    code: string,
    options?: unknown
  ): Promise<void> {
    if (
      options !== undefined &&
      (!isRecord(options) ||
        (options.keepLectures !== undefined &&
          typeof options.keepLectures !== 'boolean'))
    ) {
      throw new Error('Opzioni di eliminazione del corso non valide.')
    }
    const trimmed = code.trim()
    if (!trimmed) return

    return this.repository.runExclusive(async () => {
      const settings = await this.settingsService.getSettings()
      const courses = { ...(settings.courses || {}) }
      if (courses[trimmed]) {
        delete courses[trimmed]
        await this.settingsService.saveSettings({ courses })
      }

      await this.storage.deleteCourseInfo(trimmed)

      if (!options || !options.keepLectures) {
        const library = await this.repository.readLibrary()
        let changed = false
        for (const l of library.lectures) {
          if (l.courseCode === trimmed) {
            l.courseCode = null
            applyLaboratorySchedule(l)
            changed = true
          }
        }
        if (changed) {
          await this.repository.writeLibrary(library)
        }
        await this.settingsService.setCourseArchived(trimmed, false)
      }
    })
  }

  async renameCourse(
    oldCode: string,
    newCode: string
  ): Promise<{ updatedCount: number }> {
    const trimmedOld = oldCode.trim()
    const trimmedNew = newCode.trim()
    if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) {
      return { updatedCount: 0 }
    }

    return this.repository.runExclusive(async () => {
      const settings = await this.settingsService.getSettings()
      const sessions = await this.storage.readStudySessions()
      const library = await this.repository.readLibrary()
      const oldInfo = await this.storage.readCourseInfo(trimmedOld)
      const newInfo = await this.storage.readCourseInfo(trimmedNew)
      const updatedCount = library.lectures.filter(
        (lecture) => lecture.courseCode === trimmedOld
      ).length
      const updatedLibrary: LibraryFile = {
        ...library,
        lectures: library.lectures.map((lecture) =>
          lecture.courseCode === trimmedOld
            ? { ...lecture, courseCode: trimmedNew }
            : lecture
        )
      }
      const courses = { ...(settings.courses || {}) }
      const sourceCourse = courses[trimmedOld]
      delete courses[trimmedOld]
      if (!courses[trimmedNew] && sourceCourse) {
        courses[trimmedNew] = { ...sourceCourse, code: trimmedNew }
      }
      const courseConfigs = { ...(settings.courseConfigs || {}) }
      const archivedCourseCodes = [...new Set((settings.archivedCourseCodes || [])
        .map(code => code === trimmedOld ? trimmedNew : code))].sort()
      const sourceConfig = courseConfigs[trimmedOld]
      delete courseConfigs[trimmedOld]
      if (!courseConfigs[trimmedNew] && sourceConfig)
        courseConfigs[trimmedNew] = sourceConfig
      const updatedSessions = sessions.map((session) =>
        session.courseCode === trimmedOld
          ? { ...session, courseCode: trimmedNew }
          : session
      )

      try {
        await this.repository.writeLibrary(updatedLibrary)
        await this.storage.renameOrMergeCourseInfo(trimmedOld, trimmedNew)
        await this.settingsService.saveSettings({ courses, courseConfigs, archivedCourseCodes, legacyPublishingCourseCodes: settings.legacyPublishingCourseCodes?.map(code => code === trimmedOld ? trimmedNew : code) })
        await this.storage.writeStudySessions(updatedSessions)
        await this.examSessions.renameCourse(trimmedOld, trimmedNew)
      } catch (error) {
        const rollbackErrors: unknown[] = []
        for (const rollback of [
          () => this.repository.writeLibrary(library),
          async () => {
            await this.storage.deleteCourseInfo(trimmedOld)
            await this.storage.deleteCourseInfo(trimmedNew)
            if (oldInfo !== null)
              await this.storage.writeCourseInfo(trimmedOld, oldInfo)
            if (newInfo !== null)
              await this.storage.writeCourseInfo(trimmedNew, newInfo)
          },
          () =>
            this.settingsService.saveSettings({
              courses: settings.courses || {},
              legacyPublishingCourseCodes: settings.legacyPublishingCourseCodes,
              archivedCourseCodes: settings.archivedCourseCodes || [],
              courseConfigs: settings.courseConfigs || {}
            }),
          () => this.storage.writeStudySessions(sessions)
        ]) {
          try {
            await rollback()
          } catch (rollbackError) {
            rollbackErrors.push(rollbackError)
          }
        }
        if (rollbackErrors.length > 0) {
          logger.error(
            'course-rename',
            'Rollback incompleto della rinomina corso',
            rollbackErrors.map(String).join('\n')
          )
        }
        throw error
      }

      void this.warmUpSearchIndex()
      return { updatedCount }
    })
  }

  private async classifyLaboratory(lecture: Lecture): Promise<boolean> {
    const settings = await this.settingsService.getSettings()
    return applyLaboratorySchedule(lecture, settings.courses?.[lecture.courseCode ?? ''])
  }

  async applyScheduledLaboratories(): Promise<number> {
    return this.repository.runExclusive(async () => {
      await this.repository.initialize()
      const library = await this.repository.readLibrary()
      let count = 0
      for (const lecture of library.lectures) {
        if (await this.classifyLaboratory(lecture)) count++
      }
      if (count) await this.repository.writeLibrary(library)
      return count
    })
  }

  async matchLectureToCourse(
    recordedAt: string,
    durationSeconds: number
  ): Promise<CourseScheduleMatch | null> {
    if (!recordedAt) return null
    const recordedDate = new Date(recordedAt)
    if (isNaN(recordedDate.getTime())) return null

    const settings = await this.settingsService.getSettings()
    const courses = settings.courses || {}
    const dateIso = formatLocalCalendarDate(recordedDate)

    let bestMatch: CourseScheduleMatch | null = null

    for (const datedOnly of [true, false]) {
      for (const course of Object.values(courses)) {
        if (!course || !course.code) continue

        // Verifica date di inizio e fine semestre
        if (course.startDate && dateIso < course.startDate) continue
        if (course.endDate && dateIso > course.endDate) continue

        if (!Array.isArray(course.schedule)) continue

        const slots = datedOnly ? datedLaboratorySlots(course, recordedDate) : course.schedule
        for (const slot of slots) {
          const { confidence } = calculateScheduleOverlap(
            recordedDate,
            durationSeconds,
            slot
          )

          if (
            confidence >= 60 &&
            (!bestMatch || confidence > bestMatch.confidencePercentage)
          ) {
            const dayNames = [
              'Domenica',
              'Lunedì',
              'Martedì',
              'Mercoledì',
              'Giovedì',
              'Venerdì',
              'Sabato'
            ]
            const dayLabel =
              dayNames[slot.dayOfWeek] || `Giorno ${slot.dayOfWeek}`
            bestMatch = {
              ...(datedOnly ? { isLaboratory: true } : {}),
              lectureId: '',
              lectureTitle: '',
              recordedAt,
              durationMinutes: Math.round(durationSeconds / 60),
              matchedCourseCode: course.code,
              slot,
              confidencePercentage: confidence,
              reason: `Coincide al ${confidence}% con ${course.code} (${dayLabel} ${slot.startTime}-${slot.endTime}${slot.room ? ` ${slot.room}` : ''})`
            }
          }
        }
      }

      if (bestMatch) return bestMatch
    }
    return null
  }

  async autoAssignCoursesBySchedule(
    lectureIds?: string[],
    minConfidence = 60
  ): Promise<{ assigned: CourseScheduleMatch[]; skippedCount: number }> {
    return this.repository.runExclusive(async () => {
      const library = await this.repository.readLibrary()
      const targetLectures =
        lectureIds && lectureIds.length > 0
          ? library.lectures.filter((l) => lectureIds.includes(l.id))
          : library.lectures.filter((l) => !l.courseCode)

      const assigned: CourseScheduleMatch[] = []
      let skippedCount = 0
      let changed = false

      for (const lecture of targetLectures) {
        if (!lecture.recordedAt) {
          skippedCount++
          continue
        }
        const durationSeconds = getLectureDurationSeconds(lecture)
        const match = await this.matchLectureToCourse(
          lecture.recordedAt,
          durationSeconds
        )
        if (match && match.confidencePercentage >= minConfidence) {
          lecture.courseCode = match.matchedCourseCode
          await this.classifyLaboratory(lecture)
          match.lectureId = lecture.id
          match.lectureTitle = lecture.title || lecture.sourceAudioFileName
          assigned.push(match)
          changed = true

          this.searchIndex.indexDocument({
            id: lecture.id,
            courseCode: lecture.courseCode,
            recordedAt: lecture.recordedAt ?? '',
            markdownEnText:
              lecture.markdownEnFileName && lecture.markdownFileName
                ? ((await this.storage.readMarkdownEn(
                    lecture.markdownFileName
                  )) ?? '')
                : '',
            sourceAudioFileName: lecture.sourceAudioFileName,
            sourceTranscriptFileName: lecture.sourceTranscriptFileName ?? '',
            transcriptText: lecture.transcriptFileName
              ? ((await this.storage.readTranscript(
                  lecture.transcriptFileName
                )) ?? '')
              : '',
            markdownText: lecture.markdownFileName
              ? ((await this.storage.readMarkdown(lecture.markdownFileName)) ??
                '')
              : ''
          })
        } else {
          skippedCount++
        }
      }

      if (changed) {
        await this.repository.writeLibrary(library)
      }

      return { assigned, skippedCount }
    })
  }

  async getScratchpad(session = false): Promise<ScratchpadData> {
    const data = await this.storage.readScratchpad(session)
    validateScratchpad(data)
    return data
  }

  async saveScratchpad(data: unknown, session = false): Promise<void> {
    if (isRecord(data) && data.updatedAt === undefined) {
      data.updatedAt = new Date().toISOString()
    }
    validateScratchpad(data)
    await this.storage.writeScratchpad(data, session)
  }

  async getReminders(): Promise<Reminder[]> {
    const reminders = await this.storage.readReminders()
    validateReminders(reminders)
    return reminders
  }

  async pruneConcludedReminders(now = Date.now()): Promise<Reminder[]> {
    const reminders = await this.getReminders()
    const active = pruneConcludedReminders(reminders, now)
    if (active.length !== reminders.length) {
      await this.storage.writeReminders(active)
    }
    return active
  }

  async saveReminders(reminders: unknown): Promise<void> {
    validateReminders(reminders)
    await this.storage.writeReminders(reminders)
  }

  async getHighlights(lectureId: string): Promise<LectureHighlight[]> {
    return await this.storage.readHighlights(lectureId)
  }

  async saveHighlights(
    lectureId: string,
    highlights: unknown
  ): Promise<void> {
    validateHighlights(highlights)
    await this.storage.writeHighlights(lectureId, highlights)
  }

  async consolidateExamNotes(
    entries: Array<{ title: string; date: string; notes: string[] }>,
    language: 'it' | 'en'
  ): Promise<string> {
    const settings = await this.settingsService.getSettings()
    const keys = await this.getManagedKeys()
    return this.geminiService.consolidateExamNotes({
      keys: settings.autoRotateOnQuota ? keys : keys.slice(0, 1),
      model: settings.model,
      entries,
      language
    })
  }

  async detectUsbRecorder(customPath?: string): Promise<UsbRecorderInfo> {
    const drive = await findUsbRecorderDrive(customPath)
    if (!drive) {
      return {
        detected: false,
        files: []
      }
    }

    await this.repository.initialize()
    const library = await this.repository.readLibrary()
    const existingByChecksum = new Map(
      library.lectures.map((l) => [l.checksum, l])
    )

    const evaluatedFiles: UsbRecorderAudioFile[] = []

    for (const file of drive.files) {
      const existing = existingByChecksum.get(file.checksum)
      const durationMinutes = Math.round(file.durationSeconds / 60)
      const isDurationValid = durationMinutes >= 30

      if (existing) {
        evaluatedFiles.push({
          name: file.name,
          fullPath: file.fullPath,
          byteSize: file.byteSize,
          mtime: file.mtime,
          durationSeconds: file.durationSeconds,
          checksum: file.checksum,
          alreadyImported: true,
          existingLectureId: existing.id,
          recordedAt: existing.recordedAt ?? file.parsedRecordedAt,
          suggestedCourseCode: existing.courseCode,
          matchConfidence: 100,
          matchReason: `Già presente in archivio (${existing.courseCode ?? 'Senza corso'})`,
          criteria: {
            isDurationValid,
            durationMinutes,
            hasScheduleMatch: false,
            isDuplicate: true
          },
          defaultAction: 'discard'
        })
        continue
      }

      let suggestedCourseCode: string | null = file.parsedCourseCode
      let matchConfidence = 0
      let matchReason = ''
      let hasScheduleMatch = false

      if (file.parsedRecordedAt) {
        const match = await this.matchLectureToCourse(
          file.parsedRecordedAt,
          file.durationSeconds
        )
        if (match && match.confidencePercentage >= 60) {
          suggestedCourseCode = match.matchedCourseCode
          matchConfidence = match.confidencePercentage
          matchReason = match.reason
          hasScheduleMatch = true
        }
      }

      if (!hasScheduleMatch) {
        if (file.parsedCourseCode) {
          matchConfidence = 80
          matchReason = `Corso "${file.parsedCourseCode}" desunto dal nome file`
        } else if (!isDurationValid && file.durationSeconds > 0) {
          matchReason = `Audio breve (${durationMinutes} min): probabile registrazione parziale o di prova`
        } else {
          matchReason = 'Nessun corso corrispondente all’orario'
        }
      }

      const defaultAction =
        !isDurationValid && file.durationSeconds > 0 ? 'discard' : 'import'

      evaluatedFiles.push({
        name: file.name,
        fullPath: file.fullPath,
        byteSize: file.byteSize,
        mtime: file.mtime,
        durationSeconds: file.durationSeconds,
        checksum: file.checksum,
        alreadyImported: false,
        recordedAt: file.parsedRecordedAt,
        suggestedCourseCode,
        matchConfidence,
        matchReason,
        criteria: {
          isDurationValid,
          durationMinutes,
          hasScheduleMatch,
          isDuplicate: false
        },
        defaultAction
      })
    }

    return {
      detected: true,
      driveLetter: drive.driveLetter,
      recordPath: drive.recordPath,
      volumeName: drive.volumeName,
      freeSpaceBytes: drive.freeSpaceBytes,
      totalSpaceBytes: drive.totalSpaceBytes,
      files: evaluatedFiles
    }
  }

  async importUsbRecorderFiles(
    items: UsbImportItemSelection[]
  ): Promise<UsbImportResult> {
    const importItems = items.filter((item) => item.action === 'import')
    if (importItems.length === 0) {
      return {
        importedCount: 0,
        skippedCount: items.length,
        importedLectures: [],
        importedFilePaths: []
      }
    }

    return this.repository.runExclusive(async () => {
      await this.storage.initialize()
      await this.repository.initialize()
      const library = await this.repository.readLibrary()
      const importedLectures: Lecture[] = []
      const importedFilePaths: string[] = []
      let skippedCount = items.length - importItems.length

      for (const item of importItems) {
        const sourcePath = item.fullPath
        const sourceFileName = path.basename(sourcePath)
        const ext = path.extname(sourcePath).toLowerCase()

        if (!existsSync(sourcePath)) {
          skippedCount++
          continue
        }

        let copiedAudioFileName: string | null = null
        let copiedTranscriptFileName: string | null = null

        try {
          const checksum = await fileChecksum(sourcePath)
          if (
            library.lectures.some((lecture) => lecture.checksum === checksum)
          ) {
            skippedCount++
            continue
          }

          const fileStats = await stat(sourcePath)
          const id = randomUUID()
          const audioFileName = `${id}${ext}`
          await copyFile(
            sourcePath,
            path.join(this.storage.audioDirectory, audioFileName)
          )
          copiedAudioFileName = audioFileName

          let measuredDuration: number | null = null
          if (ext === '.mp3') {
            measuredDuration = await readMp3Duration(sourcePath).catch(
              () => null
            )
          }

          const transcriptSourcePath = path.join(
            path.dirname(sourcePath),
            `${path.basename(sourcePath, path.extname(sourcePath))}.txt`
          )
          const transcriptFileName = await this.copyTranscriptIfPresent(
            id,
            transcriptSourcePath
          )
          copiedTranscriptFileName = transcriptFileName

          const parsed = parseFileName(sourceFileName)
          const courseCode = item.courseCode ?? parsed?.courseCode ?? null
          const recordedAt = item.recordedAt ?? parsed?.recordedAt ?? null
          const title = item.title?.trim() || null

          const lecture: Lecture = {
            id,
            title,
            courseCode,
            recordedAt,
            sourceAudioFileName: sourceFileName,
            sourceTranscriptFileName: transcriptFileName
              ? path.basename(transcriptSourcePath)
              : null,
            audioFileName,
            transcriptFileName,
            markdownFileName: null,
            markdownEnFileName: null,
            byteSize: fileStats.size,
            durationSeconds: measuredDuration ?? undefined,
            checksum,
            importedAt: new Date().toISOString(),
            status: transcriptFileName ? 'transcript-available' : 'audio-only',
            studyStatus: 'da-studiare'
          }

          await this.classifyLaboratory(lecture)
          library.lectures.push(lecture)
          importedLectures.push(lecture)
          importedFilePaths.push(sourcePath)

          const transcriptContent = transcriptFileName
            ? ((await this.storage.readTranscript(transcriptFileName)) ?? '')
            : ''
          this.searchIndex.indexDocument({
            id: lecture.id,
            courseCode: lecture.courseCode ?? '',
            recordedAt: lecture.recordedAt ?? '',
            markdownEnText: '',
            sourceAudioFileName: lecture.sourceAudioFileName,
            sourceTranscriptFileName: lecture.sourceTranscriptFileName ?? '',
            transcriptText: transcriptContent,
            markdownText: ''
          })
        } catch (error) {
          logger.error(
            'usb-import',
            `Errore importazione file ${sourcePath}: ${error instanceof Error ? error.message : String(error)}`
          )
          if (copiedAudioFileName) {
            await this.storage.deleteAudio(copiedAudioFileName).catch(() => {})
          }
          if (copiedTranscriptFileName) {
            await this.storage
              .deleteTranscript(copiedTranscriptFileName)
              .catch(() => {})
          }
          skippedCount++
        }
      }

      if (importedLectures.length > 0) {
        await this.repository.writeLibrary(library)
        if (this.enableAutoProcessOnImport) {
          void this.queueAutomaticLectureProcessing(
            importedLectures.map((l) => l.id)
          )
        }
      }

      return {
        importedCount: importedLectures.length,
        skippedCount,
        importedLectures,
        importedFilePaths
      }
    })
  }

  async deleteUsbRecorderFiles(
    filePaths: string[]
  ): Promise<UsbDeleteFilesResult> {
    const errors: string[] = []
    let deletedCount = 0
    let failedCount = 0

    if (!Array.isArray(filePaths) || filePaths.length === 0) {
      return { deletedCount: 0, failedCount: 0, errors: [] }
    }

    for (const filePath of filePaths) {
      if (typeof filePath !== 'string' || !filePath.trim()) {
        continue
      }

      const normalized = path.resolve(filePath)

      // Sicurezza: bloccare categoricamente la cancellazione di percorsi appartenenti alla cartella locale Lezionify
      const appStorageDir = path.resolve(this.storage.rootDirectory)
      if (normalized.startsWith(appStorageDir)) {
        logger.warn(
          'usb-delete',
          `Tentativo di cancellazione respinto su percorso locale Lezionify: ${normalized}`
        )
        errors.push(`Percorso locale protetto: ${path.basename(normalized)}`)
        failedCount++
        continue
      }

      if (!existsSync(normalized)) {
        continue
      }

      try {
        await unlink(normalized)
        deletedCount++
        logger.info(
          'usb-delete',
          `File eliminato con successo dal registratore: ${normalized}`
        )

        // Se è presente un file di trascrizione .txt associato con lo stesso stem sul registratore, rimuovilo
        const ext = path.extname(normalized)
        const txtPath = path.join(
          path.dirname(normalized),
          `${path.basename(normalized, ext)}.txt`
        )
        if (existsSync(txtPath)) {
          await unlink(txtPath).catch(() => {})
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        logger.error(
          'usb-delete',
          `Errore eliminazione file ${normalized} dal registratore: ${msg}`
        )
        errors.push(`${path.basename(normalized)}: ${msg}`)
        failedCount++
      }
    }

    return {
      deletedCount,
      failedCount,
      errors
    }
  }

  async getAppLogs(): Promise<AppLogEntry[]> {
    return logger.getLogs()
  }

  async clearAppLogs(): Promise<void> {
    await logger.clearLogs()
  }

  async logClientMessage(
    level: LogLevel,
    source: string,
    message: string,
    details?: string
  ): Promise<void> {
    logger.log(level, source, message, details)
  }
}

class PipelineSourceChangedError extends Error {}
import { SessionStore } from './sessioneStore'
