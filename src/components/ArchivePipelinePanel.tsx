import { useState } from 'react'
import type {
  ArchivePipelineStage,
  ArchivePipelineStatus
} from '../../shared/archive'
import {
  PIPELINE_STAGE_LABELS,
  summarizeArchivePipeline
} from '../utils/archivePipelineSummary'

interface ArchivePipelinePanelProps {
  status: ArchivePipelineStatus
  onResume: () => void
  onStop: () => void
  onClear?: () => Promise<void>
  onStart?: () => void
  onSelectLecture?: (lectureId: string) => void
  onOpenSettings?: () => void
}

export function ArchivePipelinePanel({
  status,
  onResume,
  onStop,
  onClear,
  onStart,
  onSelectLecture,
  onOpenSettings
}: ArchivePipelinePanelProps) {
  const [clearing, setClearing] = useState(false)
  const [clearError, setClearError] = useState(false)
  const summary = summarizeArchivePipeline(status)
  const running = status.status === 'planning' || status.status === 'running'
  const resumable = status.status === 'paused'
  const canRetryOrAdd =
    Boolean(onStart) &&
    (status.status === 'stopped' ||
      status.status === 'completed_with_errors' ||
      (status.status === 'completed' && !status.includeTranslation))

  const showCurrentSeparately = Boolean(
    status.currentLectureTitle &&
      !summary.nextActionText.includes(status.currentLectureTitle)
  )
  const showStatusDetail = Boolean(
    status.message &&
      status.message !== summary.nextActionText &&
      (!status.currentLectureTitle || !status.message.includes(status.currentLectureTitle))
  )
  const lectureCount =
    summary.readyLectures.length +
    summary.incompleteLectures.length +
    summary.problemLectures.length

  if (status.status === 'idle' || summary.total === 0) return null

  return (
    <section
      className={`archive-pipeline-panel pipeline-${status.status}`}
      aria-live="polite"
    >
      <div className="archive-pipeline-heading">
        <div className="archive-pipeline-heading-main">
          <h2>Elaborazione archivio</h2>
          <p className="archive-pipeline-next-action">{summary.nextActionText}</p>
          {showCurrentSeparately && (
            <p className="archive-pipeline-current">
              In corso: <strong>{status.currentLectureTitle}</strong>
            </p>
          )}
          {showStatusDetail && (
            <p className="archive-pipeline-status-detail">{status.message}</p>
          )}
          {Boolean(status.queuedImportLectureIds?.length) && (
            <p className="archive-pipeline-status-detail">
              {status.queuedImportLectureIds!.length} import conservati per la coda successiva.
            </p>
          )}
        </div>
        <div className="archive-pipeline-counters" aria-label="Riepilogo esiti attività">
          {lectureCount > 0 && (
            <span className="archive-pipeline-of-total">
              {lectureCount} {lectureCount === 1 ? 'lezione' : 'lezioni'}
            </span>
          )}
          {summary.succeeded > 0 && (
            <span className="archive-pipeline-pill is-ok">
              {summary.succeeded} {summary.succeeded === 1 ? 'riuscita' : 'riuscite'}
            </span>
          )}
          {summary.skipped > 0 && (
            <span className="archive-pipeline-pill is-neutral">
              {summary.skipped} già pronte
            </span>
          )}
          {summary.problems > 0 && (
            <span className="archive-pipeline-pill is-problem">
              {summary.problems} da controllare
            </span>
          )}
          {summary.remaining > 0 && (
            <span className="archive-pipeline-pill is-pending">
              {summary.remaining} in attesa
            </span>
          )}
          <span className="archive-pipeline-of-total">su {summary.total} attività</span>
        </div>
      </div>

      {summary.problemLectures.length > 0 && (
        <div className="archive-pipeline-problems is-prominent">
          <div className="archive-pipeline-problems-header">
            <strong>
              {summary.problems} attività da controllare
            </strong>
            {summary.hasAuthOrQuotaIssue && onOpenSettings && (
              <button
                type="button"
                className="secondary-button small"
                onClick={onOpenSettings}
              >
                Impostazioni AI
              </button>
            )}
          </div>
          <ul>
            {summary.problemLectures.map((group) =>
              group.problemTasks.map((task) => (
                <li key={`${task.lectureId}-${task.stage}`} className="archive-pipeline-problem-item">
                  <div className="archive-pipeline-problem-text">
                    <strong>
                      {task.title} · {PIPELINE_STAGE_LABELS[task.stage]}
                    </strong>
                    : {task.status === 'blocked' ? 'Bloccata dalla fase precedente.' : 'Non riuscita.'}{' '}
                    {task.error}
                  </div>
                  {group.lectureId && onSelectLecture && (
                    <button
                      type="button"
                      className="secondary-button small"
                      onClick={() => onSelectLecture(group.lectureId!)}
                    >
                      Apri lezione
                    </button>
                  )}
                </li>
              ))
            )}
          </ul>
          <p className="archive-pipeline-status-detail">
            {resumable
              ? 'Correggi il problema e premi “Riprendi elaborazione”.'
              : 'Verifica il problema e usa “Elabora archivio” per riprovare. Le dispense già salvate restano intatte.'}
          </p>
        </div>
      )}

      {clearError && <p role="alert">Coda non svuotata. Riprova.</p>}

      <div className="archive-pipeline-footer-row">
        <div className="archive-pipeline-hints">
          {!status.includeTranslation && (
            <p className="archive-pipeline-translation-hint">
              Questa elaborazione non include le versioni ENG. Usa “Elabora archivio” al termine per aggiungerle.
            </p>
          )}
          {status.includeTranslation &&
            status.stageSummaries.translation.pending > 0 &&
            status.activeStage !== 'translation' && (
              <p className="archive-pipeline-translation-hint">
                {status.status === 'stopped'
                  ? 'Elaborazione interrotta: usa “Elabora archivio” per completare le versioni ENG.'
                  : status.status === 'paused'
                    ? 'Le versioni ENG inizieranno dopo le trascrizioni e le dispense ITA: premi “Riprendi elaborazione”.'
                    : 'Le versioni ENG inizieranno dopo le trascrizioni e le dispense ITA.'}
              </p>
            )}
        </div>
        <div className="archive-pipeline-actions">
          {onClear && (
            <button
              type="button"
              className="text-button danger"
              disabled={clearing}
              title="Interrompe i lavori e svuota la coda. Il materiale già salvato resta disponibile."
              onClick={async () => {
                setClearing(true)
                setClearError(false)
                try {
                  await onClear()
                } catch {
                  setClearError(true)
                } finally {
                  setClearing(false)
                }
              }}
            >
              {clearing ? 'Svuotamento…' : 'Svuota coda'}
            </button>
          )}
          {running && (
            <button
              type="button"
              className="secondary-button small"
              disabled={clearing || status.stopRequested}
              title="Completa l’attività in corso e mette in pausa il resto della coda."
              onClick={onStop}
            >
              {status.stopRequested
                ? 'Arresto dopo l’attività corrente…'
                : 'Interrompi dopo l’attività corrente'}
            </button>
          )}
          {resumable && (
            <button
              type="button"
              className="btn-primary small"
              disabled={clearing}
              onClick={onResume}
            >
              ▶ Riprendi elaborazione
            </button>
          )}
          {canRetryOrAdd && (
            <button
              type="button"
              className="secondary-button small"
              disabled={clearing}
              onClick={onStart}
            >
              ▶ Elabora archivio
            </button>
          )}
        </div>
      </div>

      {/* Technical stage breakdown moved below actions */}
      <details className="archive-pipeline-technical">
        <summary>Dettagli tecnici per fase</summary>
        <div className="archive-pipeline-stages">
          {(Object.keys(PIPELINE_STAGE_LABELS) as ArchivePipelineStage[]).map((stage) => {
            const stageSummary = status.stageSummaries?.[stage] ?? {
              total: 0,
              pending: 0,
              running: 0,
              succeeded: 0,
              failed: 0,
              blocked: 0,
              skipped: 0
            }
            return (
              <div key={stage} className="archive-pipeline-stage">
                <span>{PIPELINE_STAGE_LABELS[stage]}</span>
                <strong>
                  {stage === 'translation' && !status.includeTranslation
                    ? 'Non richieste'
                    : `${stageSummary.succeeded} riuscite / ${stageSummary.total}`}
                </strong>
                {stageSummary.skipped > 0 && <small>{stageSummary.skipped} già pronte</small>}
                {stageSummary.pending > 0 && <small>{stageSummary.pending} in attesa</small>}
                {stageSummary.running > 0 && <small>{stageSummary.running} in corso</small>}
                {stageSummary.failed > 0 && <small>{stageSummary.failed} non riuscite</small>}
                {stageSummary.blocked > 0 && (
                  <small>{stageSummary.blocked} bloccate dalla fase precedente</small>
                )}
              </div>
            )
          })}
        </div>
      </details>
    </section>
  )
}
