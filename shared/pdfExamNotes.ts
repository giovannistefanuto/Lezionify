const EXAM_NOTE_HEADING_PATTERN =
  /(?:note\s+per\s+l['’]esame|note\s+d['’]esame|indicazioni\s+per\s+l['’]esame|avvisi\s+del\s+docente|exam\s+notes|instructor\s+notices)/i

function headingLevel(line: string): number | null {
  const match = line.match(/^\s{0,3}(#{1,6})\s+(.+)$/)
  return match ? match[1].length : null
}

function isExamCalloutStart(lines: string[], index: number): boolean {
  if (!/^\s*>\s*\[!NOTE\]\s*$/i.test(lines[index] ?? '')) return false
  for (let i = index + 1; i < lines.length; i++) {
    const line = lines[i]
    if (!/^\s*>/.test(line)) break
    const stripped = line.replace(/^\s*>\s?/, '').trim()
    if (!stripped) continue
    return EXAM_NOTE_HEADING_PATTERN.test(stripped)
  }
  return false
}

function isExamHeading(line: string): number | null {
  const match = line.match(/^\s{0,3}(#{1,6})\s+(.+)$/)
  if (!match) return null
  return EXAM_NOTE_HEADING_PATTERN.test(match[2]) ? match[1].length : null
}

/** Extracts and removes exam-note callouts and headings while preserving normal didactic notes. */
export function extractAndStripExamNotes(markdown: string): {
  cleanedMarkdown: string
  examNotes: string[]
} {
  const lines = markdown.split(/\r?\n/)
  const kept: string[] = []
  const examNotes: string[] = []
  let inCodeFence = false

  for (let i = 0; i < lines.length; ) {
    const line = lines[i]
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence
      kept.push(line)
      i++
      continue
    }
    if (inCodeFence) {
      kept.push(line)
      i++
      continue
    }

    if (isExamCalloutStart(lines, i)) {
      const block: string[] = []
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        block.push(lines[i])
        i++
      }
      examNotes.push(block.join('\n').trim())
      continue
    }

    const level = isExamHeading(line)
    if (level !== null) {
      const block: string[] = [line]
      i++
      let fenceInside = false
      while (i < lines.length) {
        const current = lines[i]
        if (/^\s*```/.test(current)) fenceInside = !fenceInside
        if (!fenceInside) {
          const nextLevel = headingLevel(current)
          if (nextLevel !== null && nextLevel <= level) break
        }
        block.push(current)
        i++
      }
      examNotes.push(block.join('\n').trim())
      continue
    }

    kept.push(line)
    i++
  }

  const cleanedMarkdown = kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { cleanedMarkdown, examNotes }
}
