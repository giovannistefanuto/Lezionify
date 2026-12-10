export const COPY_GUARD_KEY = 'lezionify:memo-copy-hours:v1'
export const COPY_GUARD_DEFAULT = { start: '08:00', end: '17:30' }
export type CopyGuardHours = typeof COPY_GUARD_DEFAULT
const validTime = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
export function readCopyGuardHours(): CopyGuardHours {
  try {
    const value = JSON.parse(localStorage.getItem(COPY_GUARD_KEY) ?? 'null')
    if (validTime(value?.start) && validTime(value?.end)) return { start: value.start, end: value.end }
  } catch { /* defaults */ }
  return { ...COPY_GUARD_DEFAULT }
}
export function isCopyProtected(date: Date, hours: CopyGuardHours): boolean {
  const minute = date.getHours() * 60 + date.getMinutes()
  const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
  const start = minutes(hours.start), end = minutes(hours.end)
  return start === end || (start < end ? minute >= start && minute < end : minute >= start || minute < end)
}
export const normalizeCopyPhrase = (text: string) => text.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('it-IT')
export const COPY_PHRASES = [
  'Se copio questo memo adesso finisco a smanettare su ChatGPT o Antigravity invece di studiare: posso davvero permettermi di perdere questa ora?',
  'Le modifiche e le idee da mandare ad Antigravity possono aspettare fine giornata: adesso il mio unico lavoro è portare avanti lo studio.',
  "Smanettare con prompt e aggiornamenti sembra produttivo, ma è una trappola che mi ruba tempo agli esami: lascio questo memo lì dov'è.",
  "Copiare questa nota ora significa aprire ChatGPT o Antigravity e giochicchiare per mezz'ora: chiudo subito e torno a studiare davvero.",
  'Ogni volta che mi fermo per sistemare un dettaglio su Antigravity spezzo il ritmo di studio: questa modifica non è urgente adesso.',
  'Memo serve a parcheggiare le idee per dopo, non a lanciarle subito su ChatGPT: mi riprometto di restare concentrato sullo studio.',
  'Aggiornare strumenti e funzioni è divertente, ma gli esami non si passano smanettando: rimando questa copia a quando avrò finito di studiare.',
  'Prima di incollare questo appunto in ChatGPT o Antigravity mi chiedo: sto davvero risolvendo un blocco o sto solo cercando di giochicchiare?',
  'Il cervello usa le modifiche su Antigravity come scusa elegante per non studiare: scrivo questa frase per spezzare subito questo automatismo.',
  "Quell'aggiornamento che ho segnato in Memo funzionerà benissimo anche stasera: adesso difendo la mia sessione di studio senza aprire altre chat.",
  "Basta un minuto su ChatGPT o Antigravity per trasformare una piccola nota in un'ora persa: scelgo di non cedere alla tentazione.",
  'Se incollo questo testo adesso so già che mi metterò a provare modifiche invece di studiare: meglio fermarmi qui e riprendere dopo.',
  'Perfezionare i miei strumenti durante le ore di studio è procrastinazione travestita da lavoro: tengo chiuso Antigravity e vado avanti.',
  'Ho segnato questa idea in Memo proprio per liberare la testa, non per interrompere lo studio e correre subito su ChatGPT.',
  'Ogni deviazione su Antigravity mi costa energia mentale che serve agli esami: rimando ogni modifica tecnica a fine blocco di studio.',
  'Voglio davvero passare i prossimi quaranta minuti a giochicchiare con prompt e codice, oppure preferisco finire in pace le lezioni di oggi?',
  'Le migliorie possono aspettare il momento dedicato alla manutenzione: in questa fascia oraria la priorità assoluta è studiare senza distrazioni.',
  'Copiare questo memo ora mi trascina fuori dallo studio verso ChatGPT: mi fermo dieci secondi e decido di restare sul mio programma.',
  "Smanettare è facile e gratificante nell'immediato, ma stasera sarò contento solo se avrò studiato davvero invece di inseguire nuove modifiche.",
  "Non serve sistemare tutto nell'istante in cui mi viene in mente: lascio la nota al sicuro in Memo e ci penso dopo.",
  'Se apro Antigravity adesso per un ritocco veloce so bene che non sarà veloce: proteggo il mio tempo e torno a studiare.',
  'Gli esami hanno una data precisa, le idee su ChatGPT no: metto al primo posto lo studio e rinvio questa copia.',
  'Questa pausa serve a ricordarmi la trappola del giochicchiare al computer: nessuna modifica tecnica vale un pomeriggio di studio rovinato.',
  'Tutto ciò che ho scritto in Memo resterà lì anche più tardi: chiudo questa finestra e torno subito a fare il lavoro che conta.'
] as const

const RECENT_HISTORY_LIMIT = Math.min(8, Math.max(1, COPY_PHRASES.length - 1))
const recentCopyPhrases: string[] = []

export function pickCopyPhrase(exclude: readonly string[] = [], random: () => number = Math.random): string {
  const excluded = new Set(exclude.map(normalizeCopyPhrase))
  const candidates = COPY_PHRASES.filter(phrase => !excluded.has(normalizeCopyPhrase(phrase)))
  const pool = candidates.length > 0 ? candidates : COPY_PHRASES
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)))
  return pool[index]
}

export function selectCopyPhrase(random: () => number = Math.random): string {
  const phrase = pickCopyPhrase(recentCopyPhrases, random)
  recentCopyPhrases.push(phrase)
  if (recentCopyPhrases.length > RECENT_HISTORY_LIMIT) recentCopyPhrases.shift()
  return phrase
}

export function resetCopyPhraseHistory(): void {
  recentCopyPhrases.length = 0
}
