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
  'Mi serve davvero uscire adesso da ciò che sto studiando, oppure è solo un impulso che posso rimandare a fine sessione?',
  'Prima di incollare questi appunti altrove, controllo se riesco a chiarire il dubbio rileggendo la dispensa o finendo questo paragrafo.',
  'Ogni cambio di finestra mi costa minuti di concentrazione: se apro una chat esterna, che sia per un dubbio concreto e preciso.',
  'Il cervello cerca spesso una scusa brillante per cambiare scheda: scrivo questa frase per decidere con lucidità e non in automatico.',
  'Copiare subito sembra veloce, ma spezza il filo del ragionamento; scelgo consapevolmente se questa deviazione vale davvero il prezzo.',
  'Posso sopportare trenta secondi di incertezza prima di chiedere aiuto: spesso la risposta è già nelle righe che ho davanti.',
  'Se porto fuori questi appunti adesso, so esattamente quale domanda voglio fare e quando tornerò subito sulla mia lezione?',
  'La fatica di capire da solo è proprio il momento in cui imparo davvero: uso questa copia solo se mi aiuta davvero.',
  'Fermarmi dieci secondi a scrivere mi protegge dalla fretta: verifico che copiare ora sia una scelta utile e non semplice abitudine.',
  "Aprire un'altra finestra mentre studio è facile, ma rientrare in profondità richiede sforzo: mi chiedo se questo passaggio non possa aspettare.",
  'Un dubbio ben formulato vale molto più di una copia impulsiva: chiarisco prima nella mia testa cosa non ho ancora capito.',
  'Quando interrompo la lettura per cercare conferme immediate, perdo ritmo; decido ora se proseguire con la copia oppure restare qui.',
  "Non devo inseguire ogni curiosità nell'istante in cui nasce: posso lasciarla in Memo e riprenderla con calma alla fine del blocco.",
  'Se questa copia serve a risolvere un blocco reale, ha senso procedere; se è solo voglia di distrarmi, posso chiudere questa finestra.',
  'Il tempo di studio scorre meglio senza salti continui: confermo questa azione solo perché ho un obiettivo chiaro per i prossimi minuti.',
  'Rileggere una formula o una definizione con calma richiede pazienza, ma costruisce memoria solida molto più di una risposta pronta.',
  'Ho già provato a spiegarmi questo concetto a parole mie prima di copiare gli appunti e chiedere una mano fuori da qui?',
  'Questa pausa forzata serve a ridarmi il controllo: scelgo di copiare solo se so già come integrare la risposta nello studio.',
  'Ogni scheda aperta in più è rumore per la mente: riduco le deviazioni al minimo e tengo al centro la lezione.',
  'Preferisco finire bene un argomento piuttosto che aprirne tre insieme: valuto se questa copia accelera davvero la mia comprensione.',
  "Scrivere questa frase rallenta l'automatismo quanto basta per ricordare l'esame e decidere se questa ricerca sia davvero urgente adesso.",
  'Se il dubbio è marginale posso parcheggiarlo per dopo; se invece blocca tutto il ragionamento, allora questa copia ha un senso chiaro.',
  'La concentrazione si costruisce difendendo i piccoli confini: prima di uscire dalla pagina mi assicuro che ne valga davvero la pena.',
  'Nessuna risposta esterna sostituisce il mio lavoro attivo: copio questi appunti solo per chiarire un punto preciso e poi rientro subito.'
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
