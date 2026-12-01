# Ripresa dei benchmark per un backup AI

Richiesta del 30 novembre 2026: completare sia i confronti Q&A sospesi sia le
prove per generazione italiana e traduzione inglese. Decisione D-0634.
**Lavoro nuovamente fermato su richiesta esplicita. Nessuna ripresa automatica.**
La nuova sessione conserva 14 risposte; resta incompleta.
Le chiamate Mistral e Gemini sono terminate; risultati e revisioni conservati.
Restano da completare soltanto sessione continua, controlli finali e pubblicazione
dei documenti e strumenti di questa ripresa. Nessuna nuova release applicativa.
La pausa ha conservato 69 varianti e 12 risposte della sessione interrotta.
Queste ultime non valgono come una sessione continua di un'ora. Nuovo run
`groq-session-20261130-final`: 20 domande per modello con cadenza di tre minuti.
Nessuna integrazione nell'app o nuova release applicativa per questi test.
La ripresa e il confronto diretto Gemini sono registrati in D-0644.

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

- Le 69 varianti residue hanno prodotto risposte complete. Sono state tutte
  lette in revisione indipendente: 59 senza correzioni tecniche necessarie e
  10 da correggere con rubrica rigorosa; risultati per job in full-review.json.
  Non sono accuracy certificata né corpus identici fra i due modelli. Le
  sessioni continue finali da 20 domande per modello sono ancora in corso.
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

## Documento lungo e confronto Gemini

Il documento artificiale combinato ha **28.642 caratteri**, 51 sezioni e sei
batch della funzione di produzione. Mistral low lo completa in **332,83 s**
(5 min 33 s), costo nominale 0,117103 USD. Validazione globale passata e
revisione integrale: sezioni, numeri anche fuori dalle formule e sei blocchi
C++ conservati; tutte le etichette dei nove diagrammi sono in inglese.
La triplicazione dei tre testi è intenzionale: non prova comprensione su
nuove lezioni reali. Gli errori concettuali e i tre diagrammi DLT non validi
delle fonti restano ereditati. Nessuna correzione silenziosa del materiale.

Costo nominale noto Mistral e riserva incerta: **0,308284 USD**, inclusa tutta
la prova low e lunga. Solo 0,022040 USD di questo totale è riserva priva di
usage; i restanti importi derivano dall'usage alle tariffe standard verificate.

Per rispondere alla richiesta di confronto è stato aggiunto un esperimento
con **Gemini 4 Hydrogen**, il modello effettivamente configurato nell'app,
su tre identiche trascrizioni artificiali e tre traduzioni delle stesse
note Mistral (con gli stessi piani/segnaposto della prova low). Stessi prompt,
temperatura, output massimo 8192/16384, livelli nativi HIGH/LOW; i livelli
non garantiscono uguale quantità o qualità del ragionamento fra provider.

Hydrogen restituisce **HTTP 503 in tutte le sei richieste**, senza testo o
usage. Nessun retry SDK (attempts=1) o cambio modello implicito. La qualità
in questi casi è non valutabile: i fallimenti non sono errori di contenuto.
La riserva massima nominale di 0,603848 USD viene conservata, anche se il
supporto Google descrive i 503 come non fatturati; nessuna fattura verificata.

Esperimento separato su **Gemini 3.8 Flash**: sole tre generazioni dalle
stesse fonti con HIGH e output 8192. Guardia progressiva entro 1 USD globale,
includendo tutte le riserve precedenti: un caso non viene inviato se la sua
riserva sfora il residuo. Non eliminare le riserve per forzare altri invii.
La scelta esplicita è una misura del fallback Gemini; non sostituisce il
confronto non disponibile con Hydrogen né un test retroattivo di vecchie
risposte. **Bellman completo, DLT e C++ HTTP 503**; tutti e tre i tentativi
sono stati inviati entro la guardia progressiva. Il risultato Bellman
identifica effettivamente `gemini-3.8-flash`, usa 946 token input, 1367 di
risposta e 2117 di ragionamento, totale 4430. Nessun reasoning salvato.

Nel solo confronto diretto Bellman, la revisione indipendente preferisce
**editorialmente Gemini**: usa correttamente MRP, evita l'inserto cinese e
non inventa A come stato iniziale. Entrambi hanno calcoli e distinzioni
centrali corretti; entrambi riprendono il limite gamma<1 della fonte senza
esplicitare gamma>=0, implicito nel contesto del fattore di sconto.
Mistral: 42,51 s / 0,009596 USD; Gemini: 114,57 s / 0,013775 USD.
Una sola misura per provider, in finestre diverse: non è prova di superiorità
generale né della distribuzione delle latenze. DLT/C++ senza risposta non
ricevono uno zero di qualità; restano non valutabili per Gemini.

Totale finale nominale noto e riserve: **0,994105 USD** entro il cap 1 USD.
Di questo, 0,300019 USD è costo nominale da usage e 0,694086 USD è riserva
senza usage; non è un addebito verificato. Nessun'altra inferenza a pagamento
prevista per completare questa esecuzione.

Le credenziali Gemini sono decifrate solo in memoria in Electron senza
finestre, usando un profilo separato. Per il solo bootstrap crypto è copiato
il campo master-key **già cifrato** da Local State; origine in sola lettura,
nessun valore nei log o nella command line. `--credential-check` riproduce il
problema del profilo isolato: falliva prima della copia e passa dopo, senza
rete o AI. Il profilo e gli artefatti restano ignorati da Git.

La guardia monetaria usa tariffe Paid conservative, senza sconti cache o
Free assunti. La guida thinking descrive un limite combinato; il riferimento
generateContent di Hydrogen non esplicita altrettanto chiaramente questa
somma. Il runner verifica anche usage candidates+thoughts e interrompe
ulteriori invii se supera il cap richiesto. Nessun superamento osservato
nell’unica risposta Gemini completa; non è una certificazione della fattura.
Fonti e limiti specifici in [verifica ufficiale](modelli-backup-verifica-2026-11-30.md).

## Riproduzione e artefatti

```powershell
npm run test:qna-benchmark
npm run test:benchmark
node tools/qna_benchmark.mjs --suite all --remaining-from benchmark-20261013-v3 --candidates groq-20b,groq-120b --run groq-residual-20261130
node tools/backup_notes_benchmark.mjs
node tools/backup_translation_low.mjs
node tools/backup_gemini_benchmark.mjs
node tools/backup_gemini_benchmark.mjs --flash-notes
```

I comandi elencati non fanno inferenze; `--live` abilita gli invii. La ripresa
storica richiede gli artefatti locali: non copiarli nel repository. Un nuovo
run non deve riutilizzare un nome con configurazione differente o cancellare
marker di tentativi incerti. Il runner low attende la fine del run high e
riusa le note validate, senza rigenerarle.

Artefatti ignorati da Git:

- `local-artifacts/qna-benchmark/groq-residual-20261130/`: manifest,
  tentativi, risposte, riassunti per fase, clock e revisione indipendente;
- `local-artifacts/qna-benchmark/groq-session-20261130-final/`: nuova
  sessione continua dopo la pausa;
- `local-artifacts/backup-notes-benchmark/gemini-hydrogen-20261130/` e
  `gemini-flash38-notes-20261130/`: confronti Gemini distinti, manifest e usage;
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
