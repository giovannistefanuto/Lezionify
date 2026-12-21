import type { DictionaryDirection, DictionaryEntry } from './dictionary'

export interface TechnicalGlossaryTerm {
  en: string
  it: string
  pos?: string
  noteEn?: string
  noteIt?: string
}

/**
 * Project-owned technical glossary for CS, ML, RL and engineering study notes.
 * Offline-only, zero third-party definitions copied. Merged non-destructively
 * with the bundled FreeDict/WikDict lexicons at index load time.
 */
export const TECHNICAL_GLOSSARY_TERMS: readonly TechnicalGlossaryTerm[] = [
  // Machine Learning & Reinforcement Learning
  { en: 'overfitting', it: 'sovraadattamento', pos: 'n', noteEn: 'ML: modello troppo aderente ai dati di addestramento.', noteIt: 'ML: model fitting training data too closely.' },
  { en: 'underfitting', it: 'sottoadattamento', pos: 'n', noteEn: 'ML: modello troppo semplice per catturare i dati.', noteIt: 'ML: model too simple to capture underlying patterns.' },
  { en: 'policy', it: 'politica (policy)', pos: 'n', noteEn: 'RL: strategia che associa ogni stato a una distribuzione sulle azioni.', noteIt: 'RL: strategy mapping states to actions.' },
  { en: 'reward', it: 'ricompensa', pos: 'n', noteEn: 'RL: segnale scalare restituito dall’ambiente dopo un’azione.', noteIt: 'RL: scalar feedback signal from the environment.' },
  { en: 'reinforcement learning', it: 'apprendimento per rinforzo', pos: 'n' },
  { en: 'supervised learning', it: 'apprendimento supervisionato', pos: 'n' },
  { en: 'unsupervised learning', it: 'apprendimento non supervisionato', pos: 'n' },
  { en: 'backpropagation', it: 'retropropagazione', pos: 'n', noteEn: 'ML: propagazione all’indietro del gradiente dell’errore.', noteIt: 'ML: backward propagation of error gradients.' },
  { en: 'hyperparameter', it: 'iperparametro', pos: 'n' },
  { en: 'gradient descent', it: 'discesa del gradiente', pos: 'n' },
  { en: 'loss function', it: 'funzione di perdita', pos: 'n' },
  { en: 'value function', it: 'funzione valore', pos: 'n' },
  { en: 'state space', it: 'spazio degli stati', pos: 'n' },
  { en: 'action space', it: 'spazio delle azioni', pos: 'n' },
  { en: 'discount factor', it: 'fattore di sconto', pos: 'n' },
  { en: 'exploration', it: 'esplorazione', pos: 'n', noteEn: 'RL: ricerca di azioni non ancora valutate a fondo.' },
  { en: 'exploitation', it: 'sfruttamento', pos: 'n', noteEn: 'RL: scelta dell’azione migliore secondo la stima corrente.' },
  { en: 'dropout', it: 'dropout (regolarizzazione)', pos: 'n', noteEn: 'ML: disattivazione casuale di neuroni in addestramento.' },
  { en: 'embedding', it: 'embedding (rappresentazione vettoriale)', pos: 'n' },
  { en: 'tokenizer', it: 'tokenizzatore', pos: 'n' },
  { en: 'fine-tuning', it: 'rifinitura (fine-tuning)', pos: 'n' },
  { en: 'epoch', it: 'epoca', pos: 'n', noteEn: 'ML: passaggio completo sull’intero dataset di addestramento.' },
  { en: 'batch', it: 'lotto (batch)', pos: 'n', noteEn: 'ML: sottoinsieme di campioni elaborato in un singolo passo.' },
  { en: 'softmax', it: 'softmax', pos: 'n', noteEn: 'ML: normalizzazione esponenziale in distribuzione di probabilità.' },
  { en: 'perceptron', it: 'percettrone', pos: 'n' },
  { en: 'autoencoder', it: 'autoencoder', pos: 'n' },
  { en: 'heuristic', it: 'euristica', pos: 'n' },
  { en: 'eigenvector', it: 'autovettore', pos: 'n' },
  { en: 'eigenvalue', it: 'autovalore', pos: 'n' },
  { en: 'cross-validation', it: 'validazione incrociata', pos: 'n' },
  { en: 'regularization', it: 'regolarizzazione', pos: 'n' },
  { en: 'feature', it: 'caratteristica (feature)', pos: 'n', noteEn: 'ML: variabile o attributo in ingresso al modello.' },
  { en: 'ground truth', it: 'verità di riferimento (ground truth)', pos: 'n' },

  // Systems, Concurrency, Algorithms & Software Engineering
  { en: 'deadlock', it: 'stallo (deadlock)', pos: 'n', noteEn: 'Sistemi: blocco reciproco tra processi in attesa di risorse.' },
  { en: 'livelock', it: 'stallo attivo (livelock)', pos: 'n' },
  { en: 'starvation', it: 'attesa indefinita (starvation)', pos: 'n' },
  { en: 'mutex', it: 'mutex (mutua esclusione)', pos: 'n' },
  { en: 'semaphore', it: 'semaforo', pos: 'n' },
  { en: 'throughput', it: 'capacità di elaborazione (throughput)', pos: 'n' },
  { en: 'latency', it: 'latenza', pos: 'n' },
  { en: 'overhead', it: 'sovraccarico (overhead)', pos: 'n' },
  { en: 'idempotent', it: 'idempotente', pos: 'adj' },
  { en: 'sharding', it: 'partizionamento orizzontale (sharding)', pos: 'n' },
  { en: 'caching', it: 'memorizzazione in cache (caching)', pos: 'n' },
  { en: 'hashing', it: 'hashing (funzione di hash)', pos: 'n' },
  { en: 'middleware', it: 'middleware', pos: 'n' },
  { en: 'endpoint', it: 'endpoint (punto di accesso)', pos: 'n' },
  { en: 'benchmark', it: 'benchmark (prova di riferimento)', pos: 'n' },
  { en: 'bottleneck', it: 'collo di bottiglia', pos: 'n' },
  { en: 'race condition', it: 'corsa critica (race condition)', pos: 'n' },
  { en: 'thread-safe', it: 'sicuro per i thread (thread-safe)', pos: 'adj' },
  { en: 'rollback', it: 'ripristino (rollback)', pos: 'n' },
  { en: 'payload', it: 'carico utile (payload)', pos: 'n' }
]

const cleanHeadword = (term: string) => term.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()

export function technicalGlossaryEntries(direction: DictionaryDirection): DictionaryEntry[] {
  const entries: DictionaryEntry[] = []
  for (const term of TECHNICAL_GLOSSARY_TERMS) {
    if (direction === 'en-it') {
      entries.push({
        word: term.en,
        partOfSpeech: term.pos ?? 'n',
        pronunciation: 'glossario tecnico',
        senses: [{ translations: [term.it], definitions: term.noteEn ? [term.noteEn] : [] }]
      })
      continue
    }
    const italianHeadword = cleanHeadword(term.it)
    // Skip anglicisms identical to the English headword so automatic direction detection picks EN -> IT.
    if (italianHeadword.toLowerCase() === term.en.toLowerCase()) continue
    entries.push({
      word: italianHeadword,
      partOfSpeech: term.pos ?? 'n',
      pronunciation: 'glossario tecnico',
      senses: [{ translations: [term.en], definitions: term.noteIt ? [term.noteIt] : [] }]
    })
  }
  return entries
}
