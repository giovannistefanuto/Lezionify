import { contextBridge, ipcRenderer } from 'electron'
import type { CollectionsApi } from '../../shared/collections'

const collectionsApi: CollectionsApi = {
  state: () => ipcRenderer.invoke('collections:state'),
  saveCollection: value => ipcRenderer.invoke('collections:save', value),
  selectFiles: () => ipcRenderer.invoke('collections:select'),
  releaseSelection: token => ipcRenderer.invoke('collections:release', token),
  importFiles: request => ipcRenderer.invoke('collections:import', request),
  updateItem: (id, value) => ipcRenderer.invoke('collections:update', id, value),
  read: (id, generation) => ipcRenderer.invoke('collections:read', id, generation),
  process: (ids, notes, resume) => ipcRenderer.invoke('collections:process', ids, notes, resume),
  stop: () => ipcRenderer.invoke('collections:stop'),
  activateGeneration: (id, generation) => ipcRenderer.invoke('collections:activate', id, generation),
  openSource: (id, source) => ipcRenderer.invoke('collections:source', id, source),
  search: (query, collection, archived) => ipcRenderer.invoke('collections:search', query, collection, archived)
}
contextBridge.exposeInMainWorld('collections', collectionsApi)
import type {
  AppSettings,
  ArchiveApi,
  ArchivePipelineStatus,
  GenerationProgress,
  QnaStatusUpdate,
  QnaThread,
  StudySession,
  UpdateLecturePayload,
  VideoImportProgress
} from '../../shared/archive'

const archiveApi: ArchiveApi = {
  sessione: {
    state: () => ipcRenderer.invoke('sessione:state'),
    apply: command => ipcRenderer.invoke('sessione:apply', command)
  },
  mobileCompanion: {
    setMemoEnabled: enabled => ipcRenderer.invoke('mobile:memo', enabled),
    setProcessingEnabled: enabled => ipcRenderer.invoke('mobile:processing', enabled),
    state: () => ipcRenderer.invoke('mobile:state'),
    configure: input => ipcRenderer.invoke('mobile:configure', input),
    pairing: () => ipcRenderer.invoke('mobile:pairing'),
    publish: () => ipcRenderer.invoke('mobile:publish'),
    disable: () => ipcRenderer.invoke('mobile:disable')
  },
  beginFocusScreenshot: () => ipcRenderer.invoke('focus-screenshot:begin'),
  cancelFocusScreenshot: token => ipcRenderer.invoke('focus-screenshot:cancel', token),
  saveFocusScreenshot: (token, rect, enhanced) => ipcRenderer.invoke('focus-screenshot:save', token, rect, enhanced),
  ipadExportStatus: enabled => ipcRenderer.invoke('ipad:status', enabled),
  exportIpadDiagram: request => ipcRenderer.invoke('ipad:export', request),
  creditRepetitionReading: (id, courseCode) => ipcRenderer.invoke('repetition:credit-reading', id, courseCode),
  answerRepetition: (id, answer) => ipcRenderer.invoke('repetition:answer', id, answer),
  repetitionState: () => ipcRenderer.invoke('repetition:state'),
  selectRepetitionReference: (lectureId, language) => ipcRenderer.invoke('repetition:reference', lectureId, language),
  startRepetition: () => ipcRenderer.invoke('repetition:start'),
  resumeRepetition: id => ipcRenderer.invoke('repetition:resume', id),
  stopRepetition: () => ipcRenderer.invoke('repetition:stop'),
  readRepetition: id => ipcRenderer.invoke('repetition:read', id),
  getCourseRag: course => ipcRenderer.invoke('course-rag:state', course),
  prepareCourseSemantic: course => ipcRenderer.invoke('course-rag:prepare-semantic', course),
  manageCourseIndex: (course, action) => ipcRenderer.invoke('course-rag:manage-index', course, action),
  setCourseLectureNumber: (course, lectureId, number) => ipcRenderer.invoke('course-rag:lecture-number', course, lectureId, number),
  linkCourseFolder: course => ipcRenderer.invoke('course-rag:link', course),
  setCourseFolderEnabled: (course, enabled) => ipcRenderer.invoke('course-rag:enabled', course, enabled),
  syncCourseRag: course => ipcRenderer.invoke('course-rag:sync', course),
  addCourseDocuments: course => ipcRenderer.invoke('course-rag:add', course),
  addCourseExams: course => ipcRenderer.invoke('course-rag:add-exams', course),
  removeCourseExam: (course, sourceId) => ipcRenderer.invoke('course-rag:remove-exam', course, sourceId),
  saveCourseThread: (course, thread) => ipcRenderer.invoke('course-rag:save-thread', course, thread),
  deleteCourseThread: (course, id) => ipcRenderer.invoke('course-rag:delete-thread', course, id),
  askCourse: (course, thread, question, request, images, sourceId, sourceVersion) => ipcRenderer.invoke('course-rag:ask', course, thread, question, request, images, sourceId, sourceVersion),
  stopCourseAnswer: (course, request) => ipcRenderer.invoke('course-rag:stop', course, request),
  countCourseMentions: (course, term) => ipcRenderer.invoke('course-rag:count', course, term),
  openCoursePdf: (course, id) => ipcRenderer.invoke('course-rag:pdf', course, id),
  onCourseRagEvent: callback => {
    const handler = (_event: unknown, payload: import('../../shared/courseRag').CourseRagEvent) => callback(payload)
    ipcRenderer.on('course-rag:event', handler)
    return () => ipcRenderer.removeListener('course-rag:event', handler)
  },
  languageShortcutDiagnosticsEnabled: process.env.LEZIONIFY_TRACE_CTRL_L === '1',
  exportNotesPdf: request => ipcRenderer.invoke('archive:export-notes-pdf', request),
  onPdfExportProgress: callback => {
    const handler = (_event: unknown, progress: import('../../shared/pdfExport').PdfExportProgress) => callback(progress)
    ipcRenderer.on('archive:pdf-export-progress', handler)
    return () => ipcRenderer.removeListener('archive:pdf-export-progress', handler)
  },
  getPdfExportDocument: token => ipcRenderer.invoke('archive:pdf-export-document', token),
  pdfExportReady: (token, failed) => ipcRenderer.invoke('archive:pdf-export-ready', token, failed),
  getFocusPdf: lectureId => ipcRenderer.invoke('archive:get-focus-pdf', lectureId),
  selectFocusPdf: lectureId => ipcRenderer.invoke('archive:select-focus-pdf', lectureId),
  releaseFocusPdf: id => ipcRenderer.invoke('archive:release-focus-pdf', id),
  getArchivedCourseCodes: () => ipcRenderer.invoke('archive:get-archived-courses'),
  setCourseArchived: (code, archived) =>
    ipcRenderer.invoke('archive:set-course-archived', code, archived),
  listLectures: () => ipcRenderer.invoke('archive:list'),
  getLectureWordCounts: (lectureId) => ipcRenderer.invoke('archive:lecture-word-counts', lectureId),
  lookupDictionary: (query, direction) => ipcRenderer.invoke('archive:dictionary-lookup', query, direction),
  previewSectionRevision: (id, expected, start, instructions) => ipcRenderer.invoke('archive:section-preview', id, expected, start, instructions),
  applySectionRevision: (id, token) => ipcRenderer.invoke('archive:section-apply', id, token),
  restoreSectionRevision: id => ipcRenderer.invoke('archive:section-restore', id),
  offlineTranslationStatus: () => ipcRenderer.invoke('archive:phrase-status'),
  ambientSoundStatus: () => ipcRenderer.invoke('archive:ambient-status'),
  installAmbientSounds: soundIds => ipcRenderer.invoke('archive:ambient-install', soundIds),
  readAmbientSound: id => ipcRenderer.invoke('archive:ambient-read', id),
  youtubeAudio: {
    status: () => ipcRenderer.invoke('archive:youtube-status'),
    download: videoId => ipcRenderer.invoke('archive:youtube-download', videoId),
    cancel: videoId => ipcRenderer.invoke('archive:youtube-cancel', videoId),
    playbackUrl: videoId => ipcRenderer.invoke('archive:youtube-url', videoId),
    listCustom: () => ipcRenderer.invoke('archive:youtube-list-custom'),
    addCustom: (url, title) => ipcRenderer.invoke('archive:youtube-add-custom', url, title),
    removeCustom: videoId => ipcRenderer.invoke('archive:youtube-remove-custom', videoId)
  },
  openCompilation: (videoId, start) => ipcRenderer.invoke('archive:open-compilation', videoId, start),
  spotifyConnection: () => ipcRenderer.invoke('archive:spotify-connection'),
  configureSpotify: clientId => ipcRenderer.invoke('archive:spotify-configure', clientId),
  connectSpotify: () => ipcRenderer.invoke('archive:spotify-connect'),
  disconnectSpotify: () => ipcRenderer.invoke('archive:spotify-disconnect'),
  spotifyDevices: () => ipcRenderer.invoke('archive:spotify-devices'),
  spotifyPlayback: () => ipcRenderer.invoke('archive:spotify-playback'),
  spotifyCommand: (command, deviceId, argument) => ipcRenderer.invoke('archive:spotify-command', command, deviceId, argument),
  connectSpotifyLibrary: () => ipcRenderer.invoke('archive:spotify-library-connect'),
  selectSpotifyDevice: deviceId => ipcRenderer.invoke('archive:spotify-device', deviceId),
  spotifyLibrary: (kind, offset) => ipcRenderer.invoke('archive:spotify-library', kind, offset),
  playSpotifyItem: (uri, deviceId) => ipcRenderer.invoke('archive:spotify-play-item', uri, deviceId),
  openSpotifyItem: uri => ipcRenderer.invoke('archive:spotify-open-item', uri),
  openSpotify: () => ipcRenderer.invoke('archive:spotify-open'),
  installOfflineTranslation: () => ipcRenderer.invoke('archive:phrase-install'),
  translatePhrase: (text, direction) => ipcRenderer.invoke('archive:phrase-translate', text, direction),
  confirmAudioImport: (token, metadata, queueAfterImport) => ipcRenderer.invoke('archive:confirm-audio-import', token, metadata, queueAfterImport),
  cancelAudioImport: token => ipcRenderer.invoke('archive:cancel-audio-import', token),
  importFiles: () => ipcRenderer.invoke('archive:import-files'),
  importFolder: () => ipcRenderer.invoke('archive:import-folder'),
  selectVideos: () => ipcRenderer.invoke('archive:select-videos'),
  convertVideos: (sessionId, orderedIds) => ipcRenderer.invoke('archive:convert-videos', sessionId, orderedIds),
  saveVideoImport: (sessionId, destination) => ipcRenderer.invoke('archive:save-video-import', sessionId, destination),
  cancelVideoImport: sessionId => ipcRenderer.invoke('archive:cancel-video-import', sessionId),
  onVideoImportProgress: callback => {
    const listener = (_event: Electron.IpcRendererEvent, progress: VideoImportProgress) => callback(progress)
    ipcRenderer.on('archive:video-import-progress', listener)
    return () => ipcRenderer.removeListener('archive:video-import-progress', listener)
  },
  readTranscript: (lectureId: string) =>
    ipcRenderer.invoke('archive:read-transcript', lectureId),
  attachTranscript: (lectureId: string) =>
    ipcRenderer.invoke('archive:attach-transcript', lectureId),
  getMathRepairStatus: id => ipcRenderer.invoke('archive:math-repair-status', id),
  repairLectureMath: (id, language) => ipcRenderer.invoke('archive:repair-math', id, language),
  retryExamNotes: (id) => ipcRenderer.invoke('archive:retry-exam-notes', id),
  getTranslationRecovery: (id) => ipcRenderer.invoke('archive:translation-recovery', id),
  readMarkdown: (lectureId: string) =>
    ipcRenderer.invoke('archive:read-markdown', lectureId),
  saveMarkdown: (lectureId: string, content: string) =>
    ipcRenderer.invoke('archive:save-markdown', lectureId, content),
  renameLectureTitles: (lectureId, titles) => ipcRenderer.invoke('archive:rename-lecture-titles', lectureId, titles),
  updateLecture: (lectureId: string, updates: UpdateLecturePayload) =>
    ipcRenderer.invoke('archive:update-lecture', lectureId, updates),
  deleteLecture: (lectureId: string) =>
    ipcRenderer.invoke('archive:delete-lecture', lectureId),
  searchFullText: (query: string) =>
    ipcRenderer.invoke('archive:search-fulltext', query),
  getKeyUsage: keys => ipcRenderer.invoke('archive:key-usage', keys),
  getSettings: () => ipcRenderer.invoke('archive:get-settings'),
  saveSettings: (settings: Partial<AppSettings>) =>
    ipcRenderer.invoke('archive:save-settings', settings),
  testApiKey: (apiKey: string) =>
    ipcRenderer.invoke('archive:test-api-key', apiKey),
  generateLectureNotes: (lectureId: string, jobId?: string) =>
    ipcRenderer.invoke('archive:generate-lecture-notes', lectureId, jobId),
  generateSelectedNotes: (lectureIds: string[], jobId?: string) =>
    ipcRenderer.invoke('archive:generate-selected', lectureIds, jobId),
  transcribeAudio: (lectureId: string, jobId?: string) =>
    ipcRenderer.invoke('archive:transcribe-audio', lectureId, jobId),
  readMarkdownEn: (lectureId: string) =>
    ipcRenderer.invoke('archive:read-markdown-en', lectureId),
  translateLectureNotes: (lectureId: string, jobId?: string) =>
    ipcRenderer.invoke('archive:translate-lecture-notes', lectureId, jobId),
  translateSelectedNotes: (lectureIds: string[], jobId?: string) =>
    ipcRenderer.invoke('archive:translate-selected-notes', lectureIds, jobId),
  getTranslationCandidates: () =>
    ipcRenderer.invoke('archive:get-translation-candidates'),
  getArchivePipelineStatus: () =>
    ipcRenderer.invoke('archive:get-pipeline-status'),
  startArchivePipeline: (courseCode) => ipcRenderer.invoke('archive:start-pipeline', courseCode),
  resumeArchivePipeline: () => ipcRenderer.invoke('archive:resume-pipeline'),
  clearArchivePipeline: () => ipcRenderer.invoke('archive:clear-pipeline'),
  cancelQnaResponses: () => ipcRenderer.invoke('archive:cancel-qna'),
  requestArchivePipelineStop: () => ipcRenderer.invoke('archive:stop-pipeline'),
  printLectureNotes: () => ipcRenderer.invoke('archive:print-notes'),
  scanAndSyncLibrary: () => ipcRenderer.invoke('archive:sync-library'),
  openLibraryFolder: () => ipcRenderer.invoke('archive:open-folder'),
  getCourseStats: () => ipcRenderer.invoke('archive:get-course-stats'),
  readCourseInfo: (courseCode: string) =>
    ipcRenderer.invoke('archive:read-course-info', courseCode),
  readStudySet: (lectureId: string) =>
    ipcRenderer.invoke('archive:read-study-set', lectureId),
  generateStudySet: (lectureId: string) =>
    ipcRenderer.invoke('archive:generate-study-set', lectureId),
  loadQnaThreads: (lectureId: string) =>
    ipcRenderer.invoke('archive:load-qna', lectureId),
  saveQnaThreads: (lectureId: string, threads: QnaThread[]) =>
    ipcRenderer.invoke('archive:save-qna', lectureId, threads),
  saveQnaImage: (lectureId, threadId, input) => ipcRenderer.invoke('archive:save-qna-image', lectureId, threadId, input),
  listQnaImages: () => ipcRenderer.invoke('archive:list-qna-images'),
  readQnaImage: id => ipcRenderer.invoke('archive:read-qna-image', id),
  deleteQnaImages: selection => ipcRenderer.invoke('archive:delete-qna-images', selection),
  prepareQnaRequest: (id, thread, options) => ipcRenderer.invoke('archive:prepare-qna', id, thread, options),
  generateQnaResponse: (
    lectureId: string,
    thread: QnaThread,
    useFullContext: boolean,
    includeOtherQna = false,
    responseLength: 'brief' | 'medium' | 'long' = 'brief',
    searchOnline = false,
    thinkDeeper = false
  ) =>
    ipcRenderer.invoke(
      'archive:generate-qna',
      lectureId,
      thread,
      useFullContext,
      includeOtherQna,
      responseLength,
      searchOnline,
      thinkDeeper
    ),
  getExternalStudy: () => ipcRenderer.invoke('study:external-state'),
  commandExternalStudy: command => ipcRenderer.invoke('study:external-command', command),
  saveStudySession: (session: StudySession) =>
    ipcRenderer.invoke('archive:save-study-session', session),
  saveStudyObservations: batch => ipcRenderer.invoke('study:observe', batch),
  recordStudyPrediction: request => ipcRenderer.invoke('study:predict', request),
  resetStudyForecast: (lectureId, sessionId) => ipcRenderer.invoke('study:reset', lectureId, sessionId),
  getStudyDay: (date, filter) => ipcRenderer.invoke('study:day', date, filter),
  importLegacyStudyForecast: data => ipcRenderer.invoke('study:legacy', data),
  onStudySystemState: callback => {
    const listener = (_: unknown, state: { reason: 'suspended' | 'locked'; active: boolean }) => callback(state)
    ipcRenderer.on('study:system-state', listener)
    return () => ipcRenderer.removeListener('study:system-state', listener)
  },
  getStudyAnalytics: () => ipcRenderer.invoke('archive:get-study-analytics'),
  onStatsUpdated: (callback) => {
    const listener = (_: unknown, snapshot: import('../../shared/archive').StudyStatsSnapshot) => callback(snapshot)
    ipcRenderer.on('archive:stats-updated', listener)
    return () => ipcRenderer.removeListener('archive:stats-updated', listener)
  },
  getStudyTimeRemovalTargets: () => ipcRenderer.invoke('archive:get-study-time-removal-targets'),
  removeStudyTime: (targetId, minutes) => ipcRenderer.invoke('archive:remove-study-time', targetId, minutes),
  getLectureStudySeconds: (lectureId: string, excludedSessionId: string) =>
    ipcRenderer.invoke('archive:get-lecture-study-seconds', lectureId, excludedSessionId),
  addManualStudyTime: (courseCode: string, minutes: number, date?: string, time?: string) =>
    ipcRenderer.invoke(
      'archive:add-manual-study-time',
      courseCode,
      minutes,
      date,
      time
    ),
  getCourses: () => ipcRenderer.invoke('archive:get-courses'),
  saveCourse: (course, oldCode) =>
    ipcRenderer.invoke('archive:save-course', course, oldCode),
  deleteCourse: (code, options) =>
    ipcRenderer.invoke('archive:delete-course', code, options),
  matchLectureToCourse: (recordedAt, durationSeconds) =>
    ipcRenderer.invoke(
      'archive:match-lecture-to-course',
      recordedAt,
      durationSeconds
    ),
  autoAssignCoursesBySchedule: (lectureIds, minConfidence) =>
    ipcRenderer.invoke(
      'archive:auto-assign-courses',
      lectureIds,
      minConfidence
    ),
  detectUsbRecorder: () => ipcRenderer.invoke('archive:detect-usb-recorder'),
  importUsbRecorderFiles: (items) =>
    ipcRenderer.invoke('archive:import-usb-recorder-files', items),
  deleteUsbRecorderFiles: (filePaths) =>
    ipcRenderer.invoke('archive:delete-usb-recorder-files', filePaths),
  getSessionNotes: () => ipcRenderer.invoke('archive:get-session-notes'),
  saveSessionNotes: (data) => ipcRenderer.invoke('archive:save-session-notes', data),
  putMemoImage: data => ipcRenderer.invoke('archive:put-memo-image', data),
  readMemoImage: id => ipcRenderer.invoke('archive:read-memo-image', id),
  copyMemo: (groupId, mode) => ipcRenderer.invoke('archive:copy-memo', groupId, mode),
  getScratchpad: () => ipcRenderer.invoke('archive:get-scratchpad'),
  saveScratchpad: (data) => ipcRenderer.invoke('archive:save-scratchpad', data),
  getReminders: () => ipcRenderer.invoke('archive:get-reminders'),
  getExamReminders: () => ipcRenderer.invoke('exam-reminders:get'),
  dismissExamReminder: id => ipcRenderer.invoke('exam-reminders:dismiss', id),
  saveReminders: (reminders) =>
    ipcRenderer.invoke('archive:save-reminders', reminders),
  getHighlights: (lectureId) =>
    ipcRenderer.invoke('archive:get-highlights', lectureId),
  saveHighlights: (lectureId, highlights) =>
    ipcRenderer.invoke('archive:save-highlights', lectureId, highlights),
  getBatteryStatus: () => ipcRenderer.invoke('archive:battery-status'),
  getDeviceNoticeStatus: () => ipcRenderer.invoke('archive:device-notice-status'),
  setLanguageShortcutActive: active => ipcRenderer.invoke('archive:language-shortcut-active', active),
  onLanguageShortcut: callback => {
    const listener = () => callback()
    ipcRenderer.on('archive:language-shortcut', listener)
    return () => ipcRenderer.removeListener('archive:language-shortcut', listener)
  },
  onDeviceNotice: callback => {
    const listener = (_: unknown, notice: import('../../shared/deviceNotices').DeviceNotice) => callback(notice)
    ipcRenderer.on('archive:device-notice', listener)
    return () => ipcRenderer.removeListener('archive:device-notice', listener)
  },
  getAppLogs: () => ipcRenderer.invoke('archive:get-app-logs'),
  getAppLogDay: day => ipcRenderer.invoke('archive:get-app-log-day', day),
  clearAppLogs: () => ipcRenderer.invoke('archive:clear-app-logs'),
  logClientMessage: (level, source, message, details) =>
    ipcRenderer.invoke(
      'archive:log-client-message',
      level,
      source,
      message,
      details
    ),
  onGenerationProgress: (callback) => {
    const handler = (_event: unknown, payload: GenerationProgress) =>
      callback(payload)
    ipcRenderer.on('archive:generation-progress', handler)
    return () => {
      ipcRenderer.removeListener('archive:generation-progress', handler)
    }
  },
  onArchivePipelineProgress: (callback) => {
    const handler = (_event: unknown, payload: ArchivePipelineStatus) =>
      callback(payload)
    ipcRenderer.on('archive:pipeline-progress', handler)
    return () => {
      ipcRenderer.removeListener('archive:pipeline-progress', handler)
    }
  },
  onQnaChunk: (callback) => {
    const handler = (
      _event: unknown,
      payload: { threadId: string; chunk: string; reset?: boolean }
    ) => callback(payload)
    ipcRenderer.on('archive:qna-chunk', handler)
    return () => {
      ipcRenderer.removeListener('archive:qna-chunk', handler)
    }
  },
  publishLectures: () => ipcRenderer.invoke('archive:publish-lectures'),
  getPublishingStatus: () => ipcRenderer.invoke('archive:get-publishing-status'),
  onQnaStatus: (callback) => {
    const handler = (_event: unknown, payload: QnaStatusUpdate) =>
      callback(payload)
    ipcRenderer.on('archive:qna-status', handler)
    return () => {
      ipcRenderer.removeListener('archive:qna-status', handler)
    }
  }
}

contextBridge.exposeInMainWorld('archive', archiveApi)

const appUpdate: import('../../shared/appUpdate').AppUpdateApi = {
  getState: () => ipcRenderer.invoke('update:state'),
  check: () => ipcRenderer.invoke('update:check'),
  download: () => ipcRenderer.invoke('update:download'),
  install: () => ipcRenderer.invoke('update:install'),
  openReleases: () => ipcRenderer.invoke('update:releases'),
  acknowledge: () => ipcRenderer.invoke('update:acknowledge'),
  onState: callback => {
    const handler = (_event: unknown, state: import('../../shared/appUpdate').AppUpdateState) => callback(state)
    ipcRenderer.on('update:state-changed', handler)
    return () => { ipcRenderer.removeListener('update:state-changed', handler) }
  }
}
contextBridge.exposeInMainWorld('appUpdate', appUpdate)
