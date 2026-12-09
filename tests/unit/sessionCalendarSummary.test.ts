import { describe, expect, it } from 'vitest'
import { previousExamStudyDays, weekEventSegments } from '../../src/components/sessione/sessionCalendarSummary'
import { sessionStudyDays } from '../../shared/sessionStudyDays'

describe('continuous calendar commitments', () => {
  const week = ['2027-01-04','2027-01-05','2027-01-06','2027-01-07','2027-01-08','2027-01-09','2027-01-10']
  it('renders three days as one span, preserving overlapping events', () => {
    const segments = weekEventSegments(week, [
      { id: 'trip', start: '2027-01-05', end: '2027-01-07', label: 'Viaggio', blocking: false, excludeStudy: true },
      { id: 'other', start: '2027-01-06', end: '2027-01-06', label: 'Impegno', blocking: true }
    ])
    expect(segments).toHaveLength(2)
    expect(segments[0]).toMatchObject({ first: 1, last: 3, continuesBefore: false, continuesAfter: false })
    expect(segments[1]).toMatchObject({ first: 2, last: 2 })
  })
  it('clips at a week boundary and marks continuation in both directions', () => {
    expect(weekEventSegments(week, [{ id: 'long', start: '2027-01-03', end: '2027-01-11', blocking: false }])[0])
      .toMatchObject({ first: 0, last: 6, continuesBefore: true, continuesAfter: true })
  })
  it('clips at the month boundary without occupying blank cells', () => {
    expect(weekEventSegments([null,null,null,null,'2027-01-01','2027-01-02','2027-01-03'], [{ id: 'year', start: '2026-12-30', end: '2027-01-02', blocking: false }])[0])
      .toMatchObject({ first: 4, last: 5, continuesBefore: true, continuesAfter: false })
  })
})

describe('useful days after the previous selected exam', () => {
  const previous = { date: '2027-01-06', course: 'Primo esame', status: 'chosen' }
  const current = { date: '2027-02-06', course: 'Secondo esame', status: 'chosen' }
  it('shows 36 useful days and 30 after the previous exam, excluding its own day', () => {
    expect(sessionStudyDays('2027-01-01', current.date, [])).toBe(36)
    expect(previousExamStudyDays('2027-01-01', current, [previous, current], [])).toEqual({ days: 30, courses: ['Primo esame'] })
  })
  it('excludes days without study and ignores alternative/pending appointments', () => {
    const blocks = [{ id: 'off', start: '2027-01-10', end: '2027-01-12', blocking: false, excludeStudy: true }]
    expect(previousExamStudyDays('2027-01-01', current, [previous, { date: '2027-02-01', course: 'Alternativa', status: 'alternative' }, { date: '2027-02-02', course: 'Esito', status: 'chosen', pending: true }], blocks)?.days).toBe(27)
  })
  it('does not invent a previous exam for the first or simultaneous appointments', () => {
    expect(previousExamStudyDays('2027-01-01', previous, [previous, { ...previous, course: 'Stesso giorno' }], [])).toBeNull()
    expect(previousExamStudyDays('2027-01-07', current, [previous, current], [])).toBeNull()
  })
  it('names all selected exams on the preceding date', () => {
    expect(previousExamStudyDays('2027-01-01', current, [previous, { ...previous, course: 'Altro esame' }, current], [])?.courses).toEqual(['Primo esame', 'Altro esame'])
  })
})
