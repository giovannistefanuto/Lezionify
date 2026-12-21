import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { DictionaryIndex, type DictionaryData, type DictionaryLookupDirection, type DictionaryResult } from '../../shared/dictionary'
import { technicalGlossaryEntries } from '../../shared/technicalGlossary'

/** The only inputs are query/direction; callers cannot supply paths or URLs. */
export class LocalDictionaryService {
  private readonly indexes = new Map<DictionaryLookupDirection, Promise<DictionaryIndex>>()
  constructor(private readonly directory: string) {}
  async lookup(input: unknown, direction: unknown): Promise<DictionaryResult> {
    if (typeof input !== 'string' || input.length > 120 || (direction !== 'en-it' && direction !== 'it-en' && direction !== 'it-it')) throw new Error('Ricerca nel vocabolario non valida.')
    if (!input.trim()) return { query: '', lemma: null, inflected: false, entries: [], suggestions: [] }
    let index = this.indexes.get(direction)
    if (!index) {
      const file = direction === 'it-it' ? 'ita-ita.json.gz' : direction === 'en-it' ? 'eng-ita.json' : 'ita-eng.json'
      index = readFile(join(this.directory, file)).then(raw => {
        const data = JSON.parse((direction === 'it-it' ? gunzipSync(raw) : raw).toString('utf8')) as DictionaryData
        const entries = direction === 'it-it' ? data.entries : [...data.entries, ...technicalGlossaryEntries(direction)]
        return new DictionaryIndex({ ...data, entries })
      })
      this.indexes.set(direction, index)
    }
    try { return (await index).lookup(input, direction) }
    catch { this.indexes.delete(direction); throw new Error('Vocabolario locale non disponibile. Riprova o reinstalla Lezionify.') }
  }
}
