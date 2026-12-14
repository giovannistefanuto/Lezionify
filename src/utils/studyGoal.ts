import { correspondingSection, type SectionHeading } from './sectionAlignment'

export interface GoalAnchor {
  language: string
  fingerprint: string
  index: number
  headings: SectionHeading[]
  section: number
  fraction: number
}
export interface StudyGoal {
  id: string
  day: string
  anchor: GoalAnchor
  label: string
  status: 'active' | 'completed' | 'superseded'
  completedAt?: string
  method?: 'manual' | 'automatic'
}
export interface GoalBlock {
  words: number
  section: number
}
export function goalBlockAt(blocks: GoalBlock[], fraction: number): number {
  const total = blocks.reduce((sum, block) => sum + block.words, 0)
  const target = Math.max(0, Math.min(1, fraction)) * total
  let words = 0
  return Math.max(
    0,
    blocks.findIndex((block, i) => {
      words += block.words
      return words >= target || i === blocks.length - 1
    })
  )
}
export function resolveGoal(
  anchor: GoalAnchor,
  language: string,
  fingerprint: string,
  headings: SectionHeading[],
  blocks: GoalBlock[]
): number | null {
  if (!blocks.length) return null
  if (anchor.language === language)
    return anchor.fingerprint === fingerprint && blocks[anchor.index]
      ? anchor.index
      : null
  const section = correspondingSection(
    anchor.headings,
    headings,
    anchor.section
  )
  if (section === null) return null
  const matches = blocks
    .map((block, index) => ({ ...block, index }))
    .filter((block) => block.section === section)
  return matches.length
    ? matches[goalBlockAt(matches, anchor.fraction)].index
    : null
}
/** Count only continuous, credited foreground reading; long event-loop stalls reset it. */
export function goalDwell(
  previous: number,
  elapsed: number,
  eligible: boolean
): number {
  return eligible && elapsed > 0 && elapsed <= 2 ? previous + elapsed : 0
}
export function readGoals(lectureId: string): StudyGoal[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem('lezionify.study-goals.v1:' + lectureId) ?? '[]'
    )
    if (!Array.isArray(saved)) return []
    return saved
      .filter((goal): goal is StudyGoal =>
        Boolean(
          goal &&
          typeof goal.id === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(goal.day) &&
          ['active', 'completed', 'superseded'].includes(goal.status) &&
          goal.anchor &&
          typeof goal.anchor.language === 'string' &&
          typeof goal.anchor.fingerprint === 'string' &&
          Number.isInteger(goal.anchor.index) &&
          goal.anchor.index >= 0 &&
          Number.isInteger(goal.anchor.section) &&
          Array.isArray(goal.anchor.headings) &&
          goal.anchor.headings.every(
            (h: SectionHeading) =>
              h && typeof h.text === 'string' && Number.isInteger(h.level)
          ) &&
          Number.isFinite(goal.anchor.fraction) &&
          goal.anchor.fraction >= 0 &&
          goal.anchor.fraction <= 1 &&
          typeof goal.label === 'string'
        )
      )
      .slice(-500)
  } catch {
    return []
  }
}
