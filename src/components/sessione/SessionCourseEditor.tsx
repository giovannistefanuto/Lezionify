import { useUpdateSave } from '../../hooks/useUpdateSave'
import { useState } from 'react'
import type { AppSettings } from '../../../shared/archive'
import {
  legacyExamDates,
  type ConfirmedExamPlan,
  type ExamAppointment,
  type ExamPath,
  type ExamSessionDraft,
  type ExamStep,
  type SessionCourse
} from '../../../shared/sessione'
import { sessionId, upsertCourseAndSelect } from './editSessionDraft'

export function AppointmentFields({
  item,
  onChange,
  compact = false
}: {
  item: ExamAppointment
  onChange: (next: ExamAppointment) => void
  compact?: boolean
}) {
  const hasOptional = Boolean(item.number || item.time || item.note)
  const optionalFields = (
    <>
      <label>
        N. appello{' '}
        <input
          type="number"
          min="1"
          max="99"
          value={item.number ?? ''}
          onChange={event =>
            onChange({
              ...item,
              number: event.target.value ? event.target.valueAsNumber : undefined
            })
          }
        />
      </label>
      <label>
        Ora{' '}
        <input
          type="time"
          value={item.time ?? ''}
          onChange={event => onChange({ ...item, time: event.target.value || undefined })}
        />
      </label>
      <label>
        Nota{' '}
        <input
          maxLength={800}
          value={item.note ?? ''}
          onChange={event => onChange({ ...item, note: event.target.value || undefined })}
        />
      </label>
    </>
  )

  return (
    <>
      <label>
        Data{' '}
        <input
          type="date"
          required
          value={item.date}
          onChange={event => onChange({ ...item, date: event.target.value })}
        />
      </label>
      {compact ? (
        <details className="session-optional-details" open={hasOptional}>
          <summary>Ora, appello o nota (opzionale)</summary>
          <div className="session-optional-grid">{optionalFields}</div>
        </details>
      ) : (
        optionalFields
      )}
    </>
  )
}

function makeDefaultPath(kind: 'total' | 'partial'): ExamPath {
  return {
    id: sessionId(),
    kind,
    name: kind === 'total' ? 'Totale' : 'Parziali',
    steps: [
      {
        id: sessionId(),
        label: kind === 'total' ? 'Esame totale' : 'Parziale 1',
        number: kind === 'partial' ? 1 : undefined,
        completed: false,
        appointments: [{ id: sessionId(), date: '' }]
      }
    ]
  }
}

function initialCourseFor(draft: ExamSessionDraft, code: string, draftKey: string): SessionCourse {
  const existing = draft.courses.find(row => row.code === code)
  const fallback: SessionCourse = existing
    ? existing
    : { code, paths: code ? [makeDefaultPath('total')] : [] }
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey) || 'null')
    if (saved?.code === code && Array.isArray(saved.paths) && saved.paths.length > 0) {
      return saved as SessionCourse
    }
  } catch {
    // ignore invalid localStorage draft
  }
  return fallback.paths.length > 0 || !code ? fallback : { code, paths: [makeDefaultPath('total')] }
}

interface Props {
  draft: ExamSessionDraft
  planId: string
  today: string
  courseCode?: string
  courseOptions?: string[]
  archivedCodes?: ReadonlySet<string>
  settings: AppSettings
  onSave: (draft: ExamSessionDraft, options?: { confirm?: boolean }) => Promise<boolean>
  canSaveAndConfirm?: boolean
  busy: boolean
  confirmed?: ConfirmedExamPlan
}

export function SessionCourseEditor({
  draft,
  planId,
  today,
  courseCode: initialCourseCode,
  courseOptions = [],
  archivedCodes,
  settings,
  onSave,
  canSaveAndConfirm = false,
  busy,
  confirmed
}: Props) {
  const defaultCode = initialCourseCode || courseOptions.find(code => !archivedCodes?.has(code) && !draft.courses.some(course => course.code === code)) || courseOptions.find(code => !archivedCodes?.has(code)) || courseOptions[0] || ''
  const [selectedCode, setSelectedCode] = useState(defaultCode)
  const courseCode = initialCourseCode || selectedCode
  const draftKey = 'lezionify:session-course-draft:' + draft.id + ':' + courseCode
  const [course, setCourse] = useState<SessionCourse>(() =>
    initialCourseFor(draft, courseCode, draftKey)
  )
  useUpdateSave(async () => {
    if (courseCode) localStorage.setItem(draftKey, JSON.stringify(course))
  })
  const [allowRemoval, setAllowRemoval] = useState(false)

  const switchCourse = (nextCode: string) => {
    setSelectedCode(nextCode)
    setAllowRemoval(false)
    setCourse(
      initialCourseFor(draft, nextCode, 'lezionify:session-course-draft:' + draft.id + ':' + nextCode)
    )
  }

  const updatePath = (updated: ExamPath) =>
    setCourse(previous => ({
      ...previous,
      paths: previous.paths.map(path => (path.id === updated.id ? updated : path))
    }))
  const updateStep = (path: ExamPath, step: ExamStep) =>
    updatePath({
      ...path,
      steps: path.steps.map(row => (row.id === step.id ? step : row))
    })

  const cleanedCourse: SessionCourse = {
    ...course,
    code: courseCode,
    paths: course.paths.map(path => ({
      ...path,
      steps: path.steps.map(step => ({
        ...step,
        appointments: step.appointments.filter(item => Boolean(item.date))
      }))
    }))
  }

  const next = courseCode
    ? upsertCourseAndSelect(draft, planId, cleanedCourse, today)
    : draft
  const affected = draft.plans.filter(
    (plan, index) =>
      plan.id !== planId &&
      JSON.stringify(plan.choices) !== JSON.stringify(next.plans[index].choices)
  )
  const sources = courseCode ? legacyExamDates(settings, courseCode) : []
  const allAppointments = cleanedCourse.paths.flatMap(path =>
    path.steps.flatMap(step => step.appointments)
  )
  const priorIds = new Set(
    draft.courses
      .find(row => row.code === courseCode)
      ?.paths.flatMap(path => path.steps.flatMap(step => step.appointments.map(row => row.id)))
  )
  const affectedConfirmed = confirmed?.exams.some(
    exam =>
      exam.course === courseCode &&
      priorIds.has(exam.id) &&
      !allAppointments.some(appointment => appointment.id === exam.id)
  )
  const requiresConsent = affected.length > 0 || affectedConfirmed
  const imported = new Set(allAppointments.map(row => row.original?.date))
  const conflict = new Set(sources.map(source => source.date)).size > 1
  const sameDate = course.paths.some(path =>
    path.steps.some(step => {
      const dates = step.appointments
        .filter(row => row.date)
        .map(row => [row.date, row.time ?? '', row.number ?? ''].join('|'))
      return new Set(dates).size !== dates.length
    })
  )

  const isSinglePathSimple = course.paths.length === 1 && course.paths[0].kind !== 'unclassified'
  const activeKind = isSinglePathSimple ? course.paths[0].kind : null

  const switchSimpleMode = (kind: 'total' | 'partial') => {
    if (activeKind === kind) return
    if (course.paths.some(path => path.steps.slice(1).some(step => step.completed || step.appointments.some(item => item.date))) && !window.confirm('Passare a esame unico elimina i parziali successivi e le loro date. Continuare?')) return
    const existingAppointments = course.paths[0]?.steps[0]?.appointments ?? [{ id: sessionId(), date: '' }]
    const nextPath = makeDefaultPath(kind)
    nextPath.steps[0].appointments =
      existingAppointments.length > 0 ? existingAppointments : [{ id: sessionId(), date: '' }]
    setCourse(previous => ({ ...previous, paths: [nextPath] }))
  }

  const addPath = (kind: 'total' | 'partial') => {
    setCourse(previous => ({ ...previous, paths: [...previous.paths, makeDefaultPath(kind)] }))
  }

  function importDate(source: NonNullable<ExamAppointment['original']>) {
    const firstPath = course.paths[0]
    const appointment: ExamAppointment = { id: sessionId(), date: source.date, original: source }
    if (firstPath) {
      const step = firstPath.steps[0]
      const nonEmpty = step.appointments.filter(item => Boolean(item.date))
      updateStep(firstPath, { ...step, appointments: [...nonEmpty, appointment] })
    } else {
      const path = makeDefaultPath('total')
      path.steps[0].appointments = [appointment]
      setCourse(previous => ({ ...previous, paths: [path] }))
    }
  }

  const submit = (confirm = false) => {
    if (!courseCode) return
    void onSave(next, { confirm }).then(saved => {
      if (saved) localStorage.removeItem(draftKey)
    })
  }

  if (!courseCode) {
    return (
      <div className="session-form">
        <p>Aggiungi prima un corso in Gestione corsi per inserire gli appelli.</p>
      </div>
    )
  }

  return (
    <form
      className="session-form session-course-form"
      onSubmit={event => {
        event.preventDefault()
        if (!sameDate && !(requiresConsent && !allowRemoval)) submit(canSaveAndConfirm)
      }}
    >
      <fieldset disabled={busy} className="session-editor-body">
        <legend>{settings.courses?.[courseCode]?.name || courseCode}</legend>

        {!initialCourseCode && courseOptions.length > 0 && (
          <label>
            Corso
            <select value={courseCode} onChange={event => switchCourse(event.target.value)}>
              {courseOptions.map(code => (
                <option key={code} value={code}>
                  {settings.courses?.[code]?.name || code}
                  {archivedCodes?.has(code) ? ' (archiviato)' : ''}
                </option>
              ))}
            </select>
          </label>
        )}

        {isSinglePathSimple && (
          <div className="session-mode-toggle" role="group" aria-label="Tipo di esame">
            <button
              type="button"
              className={activeKind === 'total' ? 'is-active' : ''}
              aria-pressed={activeKind === 'total'}
              onClick={() => switchSimpleMode('total')}
            >
              Esame unico
            </button>
            <button
              type="button"
              className={activeKind === 'partial' ? 'is-active' : ''}
              aria-pressed={activeKind === 'partial'}
              onClick={() => switchSimpleMode('partial')}
            >
              Prove parziali
            </button>
          </div>
        )}

        {sources.length > 0 && (
          <div className="session-actions">
            {conflict && (
              <p role="status">
                Gestione corsi e Dashboard contengono date diverse. Puoi conservare entrambe le
                alternative.
              </p>
            )}
            {sources.map(source => (
              <button
                type="button"
                key={source.source}
                disabled={imported.has(source.date)}
                onClick={() => importDate(source)}
              >
                Importa {source.date} da{' '}
                {source.source === 'course' ? 'Gestione corsi' : 'Dashboard'}
              </button>
            ))}
          </div>
        )}

        {course.paths.map(path => (
          <fieldset key={path.id}>
            <legend>
              {path.kind === 'total'
                ? 'Esame unico'
                : path.kind === 'partial'
                  ? 'Prove parziali'
                  : 'Data precedente'}
            </legend>
            {course.paths.length > 1 && (
              <div className="session-actions">
                <label>
                  Nome percorso{' '}
                  <input
                    required
                    maxLength={100}
                    value={path.name}
                    onChange={event => updatePath({ ...path, name: event.target.value })}
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setCourse({ ...course, paths: course.paths.filter(row => row.id !== path.id) })
                  }
                >
                  Rimuovi percorso
                </button>
              </div>
            )}
            {path.steps.map((step, index) => (
              <fieldset key={step.id}>
                <legend>{step.label || `Prova ${index + 1}`}</legend>
                {path.kind === 'partial' && (
                  <div className="session-actions">
                    <label>
                      Nome prova{' '}
                      <input
                        required
                        maxLength={120}
                        value={step.label}
                        onChange={event =>
                          updateStep(path, { ...step, label: event.target.value })
                        }
                      />
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={step.completed}
                        onChange={event =>
                          updateStep(path, { ...step, completed: event.target.checked })
                        }
                      />{' '}
                      Già superato
                    </label>
                    {path.steps.length > 1 && (
                      <>
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => {
                            const steps = [...path.steps]
                            ;[steps[index - 1], steps[index]] = [steps[index], steps[index - 1]]
                            updatePath({ ...path, steps })
                          }}
                        >
                          Anticipa
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updatePath({
                              ...path,
                              steps: path.steps.filter(row => row.id !== step.id)
                            })
                          }
                        >
                          Rimuovi prova
                        </button>
                      </>
                    )}
                  </div>
                )}
                {step.appointments.map((item, i) => (
                  <fieldset className="session-appointment-row" key={item.id}>
                    <legend>
                      {step.appointments.length > 1 ? `Appello ${i + 1}` : 'Data appello'}
                    </legend>
                    <AppointmentFields
                      item={item}
                      compact
                      onChange={updated =>
                        updateStep(path, {
                          ...step,
                          appointments: step.appointments.map(row =>
                            row.id === item.id ? updated : row
                          )
                        })
                      }
                    />
                    {step.appointments.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateStep(path, {
                            ...step,
                            appointments: step.appointments.filter(row => row.id !== item.id)
                          })
                        }
                      >
                        Rimuovi data
                      </button>
                    )}
                  </fieldset>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    updateStep(path, {
                      ...step,
                      appointments: [...step.appointments, { id: sessionId(), date: '' }]
                    })
                  }
                >
                  + Aggiungi altra data
                </button>
              </fieldset>
            ))}
            {path.kind === 'partial' && (
              <button
                type="button"
                onClick={() =>
                  updatePath({
                    ...path,
                    steps: [
                      ...path.steps,
                      {
                        id: sessionId(),
                        label: `Parziale ${path.steps.length + 1}`,
                        number: path.steps.length + 1,
                        completed: false,
                        appointments: [{ id: sessionId(), date: '' }]
                      }
                    ]
                  })
                }
              >
                + Aggiungi parziale
              </button>
            )}
          </fieldset>
        ))}

        <details className="session-optional-details">
          <summary>Opzioni avanzate percorso</summary>
          <div className="session-actions">
            <button type="button" onClick={() => addPath('total')}>
              Aggiungi percorso totale
            </button>
            <button type="button" onClick={() => addPath('partial')}>
              Aggiungi percorso a parziali
            </button>
          </div>
        </details>

        {sameDate && <p role="alert">Rimuovi le date duplicate per la stessa prova.</p>}
        {requiresConsent && (
          <label>
            <input
              type="checkbox"
              checked={allowRemoval}
              onChange={event => setAllowRemoval(event.target.checked)}
            />{' '}
            {affected.length > 0
              ? `Rimuovi i riferimenti nelle bozze: ${affected.map(plan => plan.name).join(', ')}. `
              : ''}
            {affectedConfirmed
              ? `Il piano confermato «${confirmed?.name}» conserva queste date fino alla prossima conferma.`
              : ''}
          </label>
        )}
      </fieldset>
        <div className="session-actions session-editor-footer">
          {canSaveAndConfirm ? (
            <>
              <button
                type="button"
                onClick={() => submit(false)}
                disabled={busy || sameDate || Boolean(requiresConsent && !allowRemoval)}
              >
                Salva in bozza
              </button>
              <button
                type="submit"
                className="session-primary"
                disabled={busy || sameDate || Boolean(requiresConsent && !allowRemoval)}
              >
                Salva e conferma
              </button>
            </>
          ) : (
            <button
              className="session-primary"
              disabled={busy || sameDate || Boolean(requiresConsent && !allowRemoval)}
            >
              Salva esame
            </button>
          )}
        </div>

    </form>
  )
}
