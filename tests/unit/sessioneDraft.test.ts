import { describe, expect, it } from 'vitest'
import { planProblems, type ExamSessionDraft, type SessionCourse } from '../../shared/sessione'
import { postponeCourseInPlan, upsertCourseAndSelect } from '../../src/components/sessione/editSessionDraft'

function baseDraft(): ExamSessionDraft {
  return {
    id: 's1',
    name: 'Sessione',
    start: '2026-06-01',
    end: '2026-07-31',
    courses: [],
    plans: [{ id: 'p1', name: 'Principale', choices: [] }],
    unavailable: []
  }
}

describe('editSessionDraft simplified helpers', () => {
  it('auto-selects a newly added exam in the active plan and extends session bounds if needed', () => {
    const course: SessionCourse = {
      code: 'SO',
      paths: [
        {
          id: 'path-1',
          kind: 'total',
          name: 'Totale',
          steps: [
            {
              id: 'step-1',
              label: 'Esame totale',
              completed: false,
              appointments: [
                { id: 'app-1', date: '2026-06-15' },
                { id: 'app-2', date: '2026-08-10' }
              ]
            }
          ]
        }
      ]
    }

    const updated = upsertCourseAndSelect(baseDraft(), 'p1', course, '2026-06-01')
    expect(updated.end).toBe('2026-08-10')
    expect(updated.plans[0].choices).toEqual([
      { course: 'SO', pathId: 'path-1', appointments: ['app-1'], locks: [] }
    ])
    expect(planProblems(updated, updated.plans[0], new Set(), [], '2026-06-01')).toEqual([])
  })

  it('postpones a course cleanly without leaving blocking planProblems', () => {
    const course: SessionCourse = {
      code: 'SO',
      paths: [
        {
          id: 'path-1',
          kind: 'total',
          name: 'Totale',
          steps: [
            {
              id: 'step-1',
              label: 'Esame totale',
              completed: false,
              appointments: [{ id: 'app-1', date: '2026-06-15' }]
            }
          ]
        }
      ]
    }
    const withExam = upsertCourseAndSelect(baseDraft(), 'p1', course, '2026-06-01')
    const postponedPlan = postponeCourseInPlan(withExam.plans[0], 'SO')
    const nextDraft = { ...withExam, plans: [postponedPlan] }

    expect(postponedPlan.choices).toEqual([
      { course: 'SO', pathId: null, appointments: [], locks: [] }
    ])
    expect(planProblems(nextDraft, postponedPlan, new Set(), [], '2026-06-01')).toEqual([])
  })
})
