import katex from 'katex'
import { fencedBlocks, protectedTranslationSpans } from './translationIntegrity'
export interface BrokenFormula {
  id: string
  latex: string
  display: boolean
  start: number
  end: number
}
const body = (literal: string) => {
  const size =
    literal.startsWith('$$') ||
    literal.startsWith('\\[') ||
    literal.startsWith('\\(')
      ? 2
      : 1
  return {
    size,
    latex: literal.slice(size, -size),
    display: literal.startsWith('$$') || literal.startsWith('\\[')
  }
}
function valid(latex: string, display: boolean) {
  try {
    katex.renderToString(latex, {
      displayMode: display,
      throwOnError: true,
      trust: false,
      strict: 'ignore'
    })
    return true
  } catch {
    return false
  }
}
export function brokenFormulas(markdown: string): BrokenFormula[] {
  const spans = protectedTranslationSpans(markdown).filter((span) =>
    /^(\$|\\\[|\\\()/.test(markdown.slice(span.start))
  )
  // Mermaid labels can contain KaTeX too; ordinary code blocks remain completely literal.
  for (const fence of fencedBlocks(markdown).filter((block) => block.mermaid)) {
    for (const match of fence.text.matchAll(
      /(?<![\\$])\$(?!\$)(?:\\.|[^$\n])*?(?<!\\)\$/g
    ))
      spans.push({
        start: fence.start + match.index!,
        end: fence.start + match.index! + match[0].length
      })
  }
  return spans
    .sort((a, b) => a.start - b.start)
    .flatMap((span) => {
      const formula = body(markdown.slice(span.start, span.end))
      return valid(formula.latex, formula.display)
        ? []
        : [
            {
              id: `m${span.start}`,
              latex: formula.latex,
              display: formula.display,
              start: span.start + formula.size,
              end: span.end - formula.size
            }
          ]
    })
}
export async function repairMathDocument(
  markdown: string,
  complete: (formulas: BrokenFormula[]) => Promise<unknown>
) {
  const formulas = brokenFormulas(markdown)
  if (!formulas.length) return { markdown, changed: 0 }
  if (formulas.length > 200 || formulas.some((f) => f.latex.length > 20000))
    throw new Error(
      'Troppe formule o formula troppo lunga: correggi una sezione alla volta.'
    )
  const replacements = new Map<string, string>()
  for (let i = 0; i < formulas.length; i += 10) {
    const batch = formulas.slice(i, i + 10),
      result = await complete(batch)
    if (
      !result ||
      typeof result !== 'object' ||
      Array.isArray(result) ||
      Object.keys(result).length !== batch.length
    )
      throw new Error('Riparazione non applicata: risposta incompleta.')
    for (const formula of batch) {
      const latex = (result as Record<string, unknown>)[formula.id]
      if (
        typeof latex !== 'string' ||
        !latex.trim() ||
        latex.length > 20000 ||
        /(?<!\\)\$|```|~~~/.test(latex) ||
        !valid(latex, formula.display)
      )
        throw new Error('Riparazione non applicata: formule ancora non valide.')
      replacements.set(formula.id, latex)
    }
  }
  let result = markdown
  for (const formula of [...formulas].reverse())
    result =
      result.slice(0, formula.start) +
      replacements.get(formula.id)! +
      result.slice(formula.end)
  if (brokenFormulas(result).length)
    throw new Error('Riparazione non applicata: errori residui.')
  return { markdown: result, changed: formulas.length }
}
