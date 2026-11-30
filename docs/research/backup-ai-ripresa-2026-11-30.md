# Ripresa dei benchmark per un backup AI

Richiesta del 30 novembre 2026: completare sia i confronti Q&A sospesi sia le
prove per generazione italiana e traduzione inglese. Decisione D-0634.
**Lavoro fermato su richiesta dell utente. Nessuna ripresa automatica.**
Risultati Groq conservati: 69 varianti e 12 risposte di sessione; le sessioni
da 20 domande per modello restano incomplete. Il pilota Mistral low e la
prova lunga hanno terminato gli invii prima dello stop; la verifica finale
del documento lungo resta da completare. Nessuna integrazione o pubblicazione.

## Perimetro e prove recuperate

Il pilota [Mistral Q&A](mistral-qna-pilota-2026-11-23.md) era già completo:
cinque risposte, valutazione, tempi e usage salvati. Non è stato ripetuto.
I risultati non si trasferiscono automaticamente a generazione e traduzione.

Il benchmark Q&A di ottobre aveva lasciato 69 varianti Groq e due sessioni da
20 domande saltate per budget. Il nuovo run `groq-residual-20261130` seleziona
solo gli esiti `skipped/daily_budget` del run `benchmark-20261013-v3`.
Nessun vecchio risultato viene sovrascritto. Modelli, prompt, corpus,
reasoning low, output massimo 2048 e cap locali sono conservati.
I confronti sono tra giornate diverse: non una nuova misura contemporanea
sull'intero corpus per tutti i provider.

Il vecchio Qwen Cloudflare è ritirato: nessun ulteriore invio al modello e
nessuna sostituzione implicita. Disponibilità, quote, prezzi e checklist
indipendente sono nella [verifica ufficiale](modelli-backup-verifica-2026-11-30.md).

## Pilota Mistral per dispense

Tre trascrizioni artificiali con criteri indipendenti: valutazione Bellman,
omografia DLT e proprietà esclusiva C++. Nessun audio, trascrizione reale,
nuova domanda personale o credenziale inviato nei payload di queste prove.
Nessuna nuova chiamata Gemini, modifica dell'archivio o integrazione nell'app.

Il runner legge i prompt di sezione e traduzione dall'app senza eseguirla.
Per l'inglese usa sezioni, placeholder e validatori di produzione. Il controllo
automatico riguarda struttura e protezione delle formule/codice, non la
correttezza semantica delle note. La revisione manuale è distinta.

Configurazione principale: `mistral-large-4-0`, reasoning high, temperatura 0.2;
8192 token output per generazione, 16384 e JSON mode per traduzione nel run v2.
Una prima traduzione non utilizzabile ha richiesto revisione del runner:
metadati usage/finish non conservati dal parser originario, quindi causa
non determinata e riserva di costo mantenuta. Il testo italiano Bellman già
completo viene riusato. Il v2 conserva finish, usage e tipi dei contenuti
anche se manca testo finale; non salva il ragionamento privato del modello.

La traduzione low è un esperimento separato, con gli stessi documenti,
prompt, JSON mode e limite output. La prova di carico su documento combinato
ripete deliberatamente i tre testi sintetici: serve a controllare preservazione,
partizionamento e costo, non a certificare comprensione di una lezione reale.
Cap complessivo locale Mistral 1 USD includendo costo noto e riserve incerte;
nessuno sconto cache o imposta assunto. La fattura non è verificata.

## Evidenze già verificate

- Le 69 varianti residue hanno prodotto risposte complete; restano in corso
  le due sessioni distanziate di 20 domande per modello.
- I flag automatici Groq includono falsi negativi su calcoli corretti e liste
  numerate. La revisione indipendente trova anche errori reali: contaminazione
  dal testo di riempimento e indebolimento di una garanzia non sostenuto
  dalla fonte. Non convertire lo screening in accuratezza certificata.
- Bellman Mistral: calcoli corretti, ma inserto cinese nella prosa italiana e
  stato iniziale aggiunto al diagramma. L'inglese risolve l'inserto linguistico
  senza correggere le aggiunte concettuali della fonte.
- DLT Mistral: dimensione 8x9 estesa impropriamente a 4+ punti nel diagramma;
  spiegazione imprecisa del caso minimo rumoroso. Diagramma con direttive
  prima del tipo, rifiutato dal renderer Mermaid reale.
- Rendering statico con remark-math, remark-gfm e rehype-katex dell'app;
  Mermaid verificato anche con Electron nascosto, profilo isolato e rete
  bloccata. Nessun collaudo dichiarato del flusso completo nell'app.

## Misure del pilota per caso

Tempi HTTP end-to-end non streaming, senza TTFT o tempi del viewer.
Tre casi, una misura per configurazione; richieste sequenziali in finestre
diverse e segnaposto rigenerati, non una prova statistica di superiorità.

| Caso | Italiano high | Inglese high | Inglese low | Costo ENG high | Costo ENG low |
| --- | ---: | ---: | ---: | ---: | ---: |
| bellman | 42.51 s | 178.63 s | 88.49 s | 0.030057 USD | 0.017113 USD |
| dlt | 95.36 s | 167.26 s | 72.94 s | 0.024091 USD | 0.021092 USD |
| cpp | 42.88 s | 139.83 s | 71.96 s | 0.029308 USD | 0.015298 USD |

Tutte e sei le traduzioni per caso passano i controlli di integrità. Ciò
include la conservazione degli errori della fonte italiana: il traduttore
non deve riscrivere la matematica o correggere una dispensa senza consenso.
Il diagramma DLT già non valido nella fonte resta non valido in inglese.
Il pilota high comprende 0.115639 USD di costo noto e 0.022040 USD di
riserva per il tentativo privo di usage; totale prudenziale 0.137678 USD.
La prova low e quella lunga sono conteggiate separatamente nello stesso cap.

## Riproduzione e artefatti

```powershell
npm run test:qna-benchmark
npm run test:benchmark
node tools/qna_benchmark.mjs --suite all --remaining-from benchmark-20261013-v3 --candidates groq-20b,groq-120b --run groq-residual-20261130
node tools/backup_notes_benchmark.mjs
node tools/backup_translation_low.mjs
```

I comandi elencati non fanno inferenze; `--live` abilita gli invii. La ripresa
storica richiede gli artefatti locali: non copiarli nel repository. Un nuovo
run non deve riutilizzare un nome con configurazione differente o cancellare
marker di tentativi incerti. Il runner low attende la fine del run high e
riusa le note validate, senza rigenerarle.

Artefatti ignorati da Git:

- `local-artifacts/qna-benchmark/groq-residual-20261130/`: manifest,
  tentativi, risposte, riassunti per fase, clock e revisione indipendente;
- `local-artifacts/backup-notes-benchmark/mistral-20261130/`: prima prova;
- `local-artifacts/backup-notes-benchmark/mistral-20261130-v2/`: prove high,
  snapshot runner, risposte, validazione e revisione;
- `local-artifacts/backup-notes-benchmark/mistral-low-20261130/`: confronto
  low e documento combinato, con marker, piani e budget;
- `render-audit.json` e `mermaid-electron-audit.json` nella radice di
  `local-artifacts/backup-notes-benchmark/`: collaudi rendering.

Il parsing Mermaid nel solo Node incontra un limite DOMPurify: quei casi
sono non valutabili in Node, non errori del modello. L'esito Electron è
la verifica di rendering utilizzata. Risposte con errori restano conservate.
Non è necessaria una release applicativa per questi soli strumenti e report.
