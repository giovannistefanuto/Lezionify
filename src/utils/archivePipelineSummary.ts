import type {
  ArchivePipelineStage,
  ArchivePipelineStatus,
  ArchivePipelineTask
} from '../../shared/archive'

export interface PipelineLectureGroup {
  lectureId: string | null
  title: string
  tasks: ArchivePipelineTask[]
  problemTasks: ArchivePipelineTask[]
  hasAuthOrQuotaIssue: boolean
}

export interface ArchivePipelineSummary {
  total: number
  succeeded: number
  skipped: number
  failed: number
  blocked: number
  running: number
  pending: number
  remaining: number
  problems: number
  readyLectures: PipelineLectureGroup[]
  incompleteLectures: PipelineLectureGroup[]
  problemLectures: PipelineLectureGroup[]
  hasAuthOrQuotaIssue: boolean
  nextActionText: string
}

export function summarizeArchivePipeline(status: ArchivePipelineStatus): ArchivePipelineSummary {
  let succeeded = 0
  let skipped = 0
  let failed = 0
  let blocked = 0
  let running = 0
  let pending = 0

  const byLecture = new Map<string, PipelineLectureGroup>()

  status.tasks.forEach((task, index) => {
    switch (task.status) {
      case 'succeeded':
        succeeded++
        break
      case 'skipped':
        skipped++
        break
      case 'failed':
        failed++
        break
      case 'blocked':
        blocked++
        break
      case 'running':
        running++
        break
      default:
        pending++
        break
    }

    const key = task.lectureId || `__task_${index}`
    let group = byLecture.get(key)
    if (!group) {
      group = {
        lectureId: task.lectureId || null,
        title: task.title || 'Lezione',
        tasks: [],
        problemTasks: [],
        hasAuthOrQuotaIssue: false
      }
      byLecture.set(key, group)
    }
    group.tasks.push(task)
    if (task.status === 'failed' || task.status === 'blocked') {
      group.problemTasks.push(task)
      if (task.failureKind === 'authentication' || task.failureKind === 'quota_exhausted') {
        group.hasAuthOrQuotaIssue = true
      }
    }
  })

  const readyLectures: PipelineLectureGroup[] = []
  const incompleteLectures: PipelineLectureGroup[] = []
  const problemLectures: PipelineLectureGroup[] = []

  for (const group of byLecture.values()) {
    if (group.problemTasks.length > 0) {
      problemLectures.push(group)
    } else if (group.tasks.some((t) => t.status === 'running' || t.status === 'pending')) {
      incompleteLectures.push(group)
    } else {
      readyLectures.push(group)
    }
  }

  const problems = failed + blocked
  const remaining = running + pending
  const hasAuthOrQuotaIssue = problemLectures.some((group) => group.hasAuthOrQuotaIssue)

  let nextActionText = status.message
  if ((status.status === 'running' || status.status === 'planning') && status.stopRequested) {
    nextActionText =
      'Arresto richiesto: terminerà l’attività in corso e metterà in pausa le restanti.'
  } else if (status.status === 'paused') {
    nextActionText = hasAuthOrQuotaIssue
      ? 'Elaborazione in pausa per chiave API o quota: controlla le Impostazioni AI e poi premi «Riprendi elaborazione».'
      : 'Elaborazione in pausa: controlla gli avvisi sotto e premi «Riprendi elaborazione» quando sei pronto.'
  } else if (status.status === 'completed_with_errors') {
    nextActionText = `${problemLectures.length} ${problemLectures.length === 1 ? 'lezione da controllare' : 'lezioni da controllare'}. Verifica gli errori qui sotto e usa «Elabora archivio» per riprovare.`
  } else if (status.status === 'stopped') {
    nextActionText =
      'Elaborazione interrotta. Il materiale già salvato è conservato; usa «Elabora archivio» per completare il resto.'
  } else if (status.status === 'completed') {
    nextActionText = !status.includeTranslation
      ? 'Elaborazione completata (solo ITA). Usa «Elabora archivio» per aggiungere le versioni ENG mancanti.'
      : 'Elaborazione completata: tutte le lezioni della coda sono pronte.'
  }

  return {
    total: status.tasks.length,
    succeeded,
    skipped,
    failed,
    blocked,
    running,
    pending,
    remaining,
    problems,
    readyLectures,
    incompleteLectures,
    problemLectures,
    hasAuthOrQuotaIssue,
    nextActionText
  }
}

export const PIPELINE_STAGE_LABELS: Record<ArchivePipelineStage, string> = {
  transcription: 'Trascrizioni',
  notes: 'Dispense ITA',
  logistics: 'Note del corso',
  translation: 'Versioni ENG'
}
