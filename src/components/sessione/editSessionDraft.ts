import { listSessionAppointments, type ExamAppointment, type ExamPlan, type ExamSessionDraft, type SessionCourse } from '../../../shared/sessione'

export const sessionId = () => crypto.randomUUID()

export function chooseAppointment(draft: ExamSessionDraft, plan: ExamPlan, id: string): ExamPlan {
  const match = listSessionAppointments(draft).find(row => row.appointment.id === id)
  if (!match) return plan
  const { course, path, step } = match
  const previous = plan.choices.find(choice => choice.course === course.code)
  const current = previous?.pathId === path.id ? previous.appointments : []
  const sameStep = new Set(step.appointments.map(appointment => appointment.id))
  const appointments = [...current.filter(appointment => !sameStep.has(appointment)), id]
  const locks = previous?.locks.filter(appointment => appointments.includes(appointment)) ?? []
  return {
    ...plan,
    choices: [...plan.choices.filter(choice => choice.course !== course.code),
      { course: course.code, pathId: path.id, appointments, locks }]
  }
}

export function replaceSessionCourse(draft: ExamSessionDraft, updated: SessionCourse): ExamSessionDraft {
  const paths = new Map(updated.paths.map(path => [path.id, new Set(path.steps.flatMap(step => step.appointments.map(row => row.id)))]))
  return {
    ...draft,
    courses: draft.courses.some(course => course.code === updated.code)
      ? draft.courses.map(course => course.code === updated.code ? updated : course)
      : [...draft.courses, updated],
    plans: draft.plans.map(plan => ({
      ...plan,
      choices: plan.choices.map(choice => {
        if (choice.course !== updated.code || !choice.pathId) return choice
        const remaining = paths.get(choice.pathId)
        const appointments = choice.appointments.filter(id => remaining?.has(id))
        return { ...choice, pathId: remaining ? choice.pathId : null, appointments,
          locks: choice.locks.filter(id => appointments.includes(id)) }
      })
    }))
  }
}

export function postponeCourseInPlan(plan: ExamPlan, courseCode: string): ExamPlan {
  return {
    ...plan,
    choices: [
      ...plan.choices.filter(choice => choice.course !== courseCode),
      { course: courseCode, pathId: null, appointments: [], locks: [] }
    ]
  }
}

export function upsertCourseAndSelect(
  draft: ExamSessionDraft,
  planId: string,
  updated: SessionCourse,
  today?: string
): ExamSessionDraft {
  const replaced = replaceSessionCourse(draft, updated)
  const validDates = updated.paths
    .flatMap(path => path.steps.flatMap(step => step.appointments.map(item => item.date)))
    .filter(Boolean)
    .sort()
  const start = validDates[0] && validDates[0] < replaced.start ? validDates[0] : replaced.start
  const end = validDates.at(-1) && validDates.at(-1)! > replaced.end ? validDates.at(-1)! : replaced.end

  const plans = replaced.plans.map(plan => {
    if (plan.id !== planId) return plan
    const existing = plan.choices.find(choice => choice.course === updated.code)
    const activePath =
      (existing?.pathId ? updated.paths.find(path => path.id === existing.pathId) : undefined) ??
      updated.paths.find(path => path.steps.some(step => step.appointments.some(item => Boolean(item.date))))
    if (!activePath) return plan

    const existingSet = new Set(existing?.pathId === activePath.id ? existing.appointments : [])
    const appointments: string[] = []
    for (const step of activePath.steps) {
      if (step.completed) continue
      const kept = step.appointments.find(item => item.date && existingSet.has(item.id))
      if (kept) {
        appointments.push(kept.id)
        continue
      }
      const dated = step.appointments
        .filter(item => Boolean(item.date))
        .sort((a, b) => a.date.localeCompare(b.date))
      const pick = (today ? dated.find(item => item.date >= today) : undefined) ?? dated[0]
      if (pick) appointments.push(pick.id)
    }
    const locks = (existing?.locks ?? []).filter(id => appointments.includes(id))
    return {
      ...plan,
      choices: [
        ...plan.choices.filter(choice => choice.course !== updated.code),
        { course: updated.code, pathId: activePath.id, appointments, locks }
      ]
    }
  })

  return { ...replaced, start, end, plans }
}

export function setExamAppointment(draft: ExamSessionDraft, appointment: ExamAppointment): ExamSessionDraft {
  return { ...draft, courses: draft.courses.map(course => ({ ...course,
    paths: course.paths.map(path => ({ ...path, steps: path.steps.map(step => ({
      ...step, appointments: step.appointments.map(row => row.id === appointment.id ? appointment : row)
    })) }))
  })) }
}
