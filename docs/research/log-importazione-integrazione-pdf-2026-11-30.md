# Log, importazione durante la pipeline e integrazione PDF

Valutazione del 30 novembre 2026, prima delle modifiche applicative richieste.
Le proposte non sono implementate né decisioni architetturali adottate.
Nessun PDF o testo personale è stato inviato a servizi AI. Nessuna release.

## Esito della valutazione

1. **Log traduzione:** intervento circoscritto e utile. Mostrare sezioni totali,
   gruppi pianificati, gruppo corrente e sezioni già completate. Separare le
   richieste logiche dai tentativi fisici e dalle riparazioni.
2. **Importazione concorrente:** fattibile riutilizzando la coda esistente.
   Il pulsante è oggi disabilitato durante la pipeline; non basta però
   riabilitarlo per garantire il risultato richiesto anche per i video.
3. **Integrazione PDF:** fattibile come proposta verificabile con anteprima.
   Non è ancora dimostrata l'affidabilità di estrazione e abbinamento automatici.
   Consiglio un pilota prima della funzione definitiva, con pagine complete come
   riferimento sicuro e ritagli come miglioramento verificabile.

## 1. Log della traduzione

In `electron/main/ai/translationDocument.ts`, `prepareTranslationDocument`
assegna gli ID s0, s1, ecc.; `partitionTranslationDocument` raggruppa sezioni
fino a circa 6.000 caratteri di testo protetto o 16 sezioni. Una singola sezione
più lunga resta intera: 6.000 non è un limite rigido al payload della richiesta.
Ogni gruppo produce una richiesta logica. La richiesta include anche il contesto
dell'intero documento. Gli eventuali gruppi da correggere vengono calcolati
successivamente, una volta validata la prima traduzione.

Quindi **numero di sezioni e numero di chiamate non coincidono**. Nel log
fornito s8-s9-s10-s11-s12 identifica cinque sezioni di una richiesta;
non rivela quante sezioni contenga la dispensa o quanti gruppi restino.
Gli ID sono a base zero: l'etichetta per l'utente può indicare sezioni 9–13,
conservando gli ID tecnici nei dettagli.

`geminiRequestManager.ts` registra la coda globale con `queueLength` e
`activeCount`, non tutto il lavoro futuro della traduzione. `maxTotalAttempts`
è un budget di tentativi, non una previsione delle chiamate necessarie.
`archive.ts` mostra già un avanzamento in gruppi, ma il log di accodamento
non contiene questa informazione.

Esempio di testo proposto, con numeri esclusivamente illustrativi:

> Traduzione inglese: gruppo 3 di 7, 5 sezioni nel gruppo; 8 di 30 sezioni
> completate, 22 ancora da completare. Minimo 7 richieste pianificate;
> ulteriori tentativi o correzioni saranno conteggiati separatamente.

Le 22 sezioni includono quelle del gruppo appena accodato. Nei dettagli:
`sectionCount`, `batchIndex`, `batchCount`, `batchSectionCount`,
`completedSectionCount`, `remainingSectionCount`, fase iniziale/riparazione.
Il piano deve essere associato alla revisione della fonte, senza ricostruirlo
analizzando la stringa `actionId`.

Per il lavoro dell'intero archivio, aggiungere anche lezioni totali e corrente:
la segmentazione esatta delle lezioni la cui dispensa non esiste ancora non è
conoscibile in anticipo. Il totale esatto dei gruppi va mostrato per ciascuna
dispensa appena disponibile; il totale finale dei tentativi solo a consuntivo.

Verifiche previste: documento con più gruppi, sezione lunga, correzione,
retry, annullamento e priorità Q&A. Le attese o i retry non devono aumentare
le sezioni completate né far apparire conclusa una traduzione non validata.

## 2. Importazione mentre il lavoro continua

`src/components/LectureList.tsx` disabilita il menu Importa quando
`isPipelineRunning` è vero. `ArchivePipeline` già conserva un insieme
`pendingImports`, lo salva come `queuedImportLectureIds` e gestisce il passaggio
al lotto seguente dopo un completamento riuscito, rispettando stop e preferenze.
I test esistenti coprono import multipli, deduplicazione degli ID, arrivi
durante la pianificazione e conservazione della coda dopo stop o quota.

Gli MP3 confermati passano da `ArchiveService.importFiles` e, con elaborazione
automatica abilitata, da `queueAutomaticLectureProcessing`. La selezione e la
compilazione dei metadati possono quindi essere separate dal lavoro AI.

**Particolarità dei video:** `saveVideoImport` salva la lezione ma volutamente
non avvia l'AI. Va previsto il comando esplicito «Aggiungi alla coda dopo
l'elaborazione attuale», evitando che la sola conversione autorizzi nuovi invii.
Durante una pipeline, il comportamento richiesto è appendere i nuovi lavori,
senza cambiare il piano o interrompere la richiesta corrente. Fuori dalla
pipeline restano coerenti le preferenze di importazione già presenti.

Flusso proposto:

1. Importa resta disponibile; scegliere MP3/cartella oppure video.
2. Corso, data, ordine dei video e altri metadati si compilano normalmente.
3. Conversione e copia sono locali; la pipeline AI continua.
4. La conferma mostra «Importato, in attesa dopo il lavoro corrente» quando
   l'accodamento AI è stato richiesto; altrimenti «Importato, da elaborare».
5. Stop, quota o errore non devono perdere i nuovi file né avviare un secondo
   orchestratore. La coda rimane visibile e riprendibile.

Importazione non significa assenza assoluta di contesa: conversione video,
hash e copie consumano CPU e disco. `importFiles` tiene attualmente il lock
del repository anche durante operazioni sui file; può quindi ritardare un
salvataggio della pipeline. Va misurato e, se necessario, preparato il file
fuori dal lock, ricontrollando duplicati e stato nella breve fase di commit.
Non promettere prestazioni invariate prima della prova con un video reale.

Verifiche previste: import durante trascrizione, generazione e traduzione;
conversione multipla e riordino; annullamento del solo import; doppioni;
riavvio con coda salvata; stop/quota; errore di salvataggio; aggiornamento app.
La richiesta AI in corso deve conservare identità ed esito durante l'import.

## 3. PDF di esempio: cosa è stato verificato

Inventario strutturale locale di tutti i 121 fogli con Poppler `pdfinfo`,
`pdfimages -list` e `pdftotext -bbox`; controllo visivo di sei pagine per PDF
(18 in totale). Non è una revisione semantica completa di tutte le figure.
I file originali e i derivati visivi restano locali ed esclusi da Git.

| Campione | Pagine | Occorrenze raster, escluse maschere | Oggetti raster distinti per riferimento PDF | Pagine con raster |
| --- | ---: | ---: | ---: | ---: |
| A | 42 | 39 | 33 | 9 |
| B | 11 | 36 | 17 | 11 |
| C | 68 | 127 | 48 | 63 |

Sono conteggi di oggetti, **non di figure didattiche**. Le maschere escluse
sono rispettivamente 35, 25 e 2. Oggetti distinti possono contenere copie
visivamente uguali; oggetti ripetuti possono essere utili in contesti diversi.

- A: prevalgono testo e formule; estrarre soltanto raster non rappresenta
  tutte le informazioni visibili. I grafici vettoriali richiedono rendering.
- B: foto, schemi e relative scritte convivono; due riferimenti raster
  ricorrono 11 e 10 volte. Nel campione visivo sono presenti intestazioni
  decorative ripetute. La deduplicazione va verificata, non basata solo sul numero.
- C: formule, grafici, pseudocodice e annotazioni; alcune slide sono progressive.
  Una pagina non restituisce parole al parser, ma ciò non prova che sia vuota.
  L'immagine isolata può perdere annotazioni e spiegazione adiacenti.

Questi campioni mostrano già perché «estrai tutte le immagini» sarebbe fragile.
Non sono tutti PDF costituiti esclusivamente da una scansione per pagina.

## 4. Proposta robusta per l'integrazione

### Acquisizione e figure

Il pulsante può comparire nella scheda della lezione con ITA e ENG presenti,
come richiesto. La selezione di uno o più PDF crea un lavoro locale separato,
legato agli hash delle due dispense e dei PDF. Conservare gli originali.

Renderizzare le pagine con il PDF.js già presente nel progetto. Il viewer
attuale dimostra rendering, allegati pagina e ritaglio ad alta risoluzione;
non dimostra rilevamento automatico delle figure. Nessuna nuova dipendenza è
giustificata in questa fase. Rendering paginato con memoria limitata e lavoro
fuori dalle operazioni critiche del lettore.

Per il primo pilota confrontare:

- pagina intera: conserva relazioni e non perde parti del grafico, ma è ingombrante;
- ritaglio della pagina renderizzata: più leggibile nella dispensa, ma richiede
  localizzazione affidabile e margini per titolo, assi, legenda e annotazioni;
- collage quattro per pagina: utile per un'anteprima locale, da confrontare
  come variante sperimentale dell'input AI.

Un PDF da PowerPoint è gestibile: renderizzarne la pagina conserva anche gli
elementi vettoriali. Nei casi incerti usare la slide intera e consentire il
ritaglio manuale; non salvare automaticamente una figura mozzata.
Le slide progressive vanno raggruppate senza cancellare varianti informative.

### Catalogazione e contesto

Gli ID delle immagini vengono generati localmente e passati al modello,
che deve restituire gli stessi ID. Il catalogo contiene pagina, descrizione,
etichette riconosciute, tipo e possibilità di esclusione motivata. Coordinate
e provenienza rimangono dati verificabili, non testo libero da reinterpretare.

Iniziare con titolo lezione, indice e testo della slide. Aggiungere gli estratti
pertinenti della dispensa quando necessari. Provare separatamente l'intera
dispensa: può aiutare, ma aumenta il contesto ripetuto e può indurre ad adattare
la descrizione all'argomento atteso. Non è dimostrato che più contesto riduca
in generale le capacità del modello.

Quattro immagini separate possono stare nella stessa richiesta: non servono
quattro chiamate. Un collage a dimensione fissa dimezza circa la larghezza
disponibile per ogni figura in una griglia 2×2. Si rischia di perdere scritte e
assi; l'A4 non è un vincolo utile per l'analisi del modello.
Vedi [verifica delle API e fonti primarie](integrazione-pdf-fonti-2026-11-30.md).

### Abbinamento e applicazione

La seconda fase confronta catalogo e blocchi della dispensa. Restituire solo
gli inserimenti proposti, con `imageId`, `afterBlockId`, motivazione e possibilità
di nessun abbinamento. Non serve elencare ogni paragrafo che non riceve immagini.
Per i casi ambigui, il modello deve poter rivedere la figura: una descrizione
breve può perdere informazioni decisive.

Gli ID dei blocchi devono appartenere a una revisione precisa; non basta
«paragrafo 35», che cambia quando si modifica il testo. Occorre un manifesto
dei blocchi con ID locali, hash e contesto. La traduzione attuale mantiene
sezioni corrispondenti, non una garanzia di paragrafi identici: usare lo stesso
abbinamento ITA/ENG soltanto dove la corrispondenza è verificata, altrimenti
richiedere un abbinamento inglese separato o usare l'ancora di sezione.

L'output JSON è un contratto sintattico: non certifica che l'immagine sia quella
corretta. Controlli locali obbligatori: ID esistenti, rettangoli validi, revisione
invariata, nessun percorso arbitrario, inserimenti non duplicati e limiti di quantità.
Le istruzioni eventualmente contenute nei PDF sono dati, non comandi.

Anteprima affiancata: paragrafo, figura ingrandibile, pagina originale;
accetta, sposta, escludi e ripristina originale. Per l'MVP proporrei conferma
dell'intera bozza prima di applicare, con evidenza dei casi ambigui. Nessuna
riscrittura della dispensa e nessuna traduzione delle scritte dentro l'immagine.
Le didascalie possono essere bilingui, distinguendo testo generato e fonte.

Conservare immagini e mappa degli inserimenti come derivazione locale distinta
dal Markdown sorgente. L'applicazione deve essere atomica, ripetibile senza
duplicati e annullabile; fonte modificata significa anteprima da ricalcolare.
Riutilizzare cataloghi solo con la stessa fonte e versione del procedimento.
Rendere le immagini disponibili in lettura ordinaria, Focus ed export PDF;
verificare zoom, caricamento locale, salto pagina e ancore dello studio.

## 5. Chiamate, costi e tempi

Due fasi logiche non significano necessariamente due richieste API. Con N
figure e gruppi da B, la catalogazione richiede almeno ceil(N/B) richieste;
aggiungere l'abbinamento, eventuale localizzazione visiva delle figure e
controlli mirati. Esempio: 30 figure in gruppi da 8 significano 4 richieste
di catalogazione più almeno una di abbinamento. Se il modello deve prima
esaminare 121 pagine in gruppi da 8 per localizzare le figure, si aggiungono
16 richieste: occorre scegliere e misurare il percorso, non nascondere questo costo.
Usando direttamente le pagine come figure, localizzazione e catalogazione
possono essere un'unica fase.

Il [rapporto API](integrazione-pdf-fonti-2026-11-30.md) documenta tariffe e
un esempio ipotetico: 30 immagini high, 20.000 token di altro input complessivo
e 8.000 token output fatturabili costano circa 0,14 USD con Hydrogen o 0,07 USD
con Flash 3.8 alle tariffe verificate oggi. Non include un'ulteriore analisi
completa delle pagine, retry o output superiore all'ipotesi; non è un preventivo
dei tre PDF né una misura della tariffa applicata all'account personale.

Confronto storico locale: snapshot 20–30 novembre, 8.311 eventi; aggregato
ricalcolato dal log senza invii remoti e identico nei tempi al file disponibile.
Lo strumento locale supera i suoi tre test Python. Nessun contenuto, ID o
percorso personale viene riportato qui.

| Misura | Campioni continui riusciti | Mediana |
| --- | ---: | ---: |
| Trascrizione | 5 | 9,3 min |
| Generazione italiana | 7 | 15,1 min |
| Traduzione inglese | 7 | 7,9 min |
| Intero ciclo: somma dei tempi delle fasi | 3 | 21,5 min |
| Intero ciclo: tempo trascorso inizio-fine | gli stessi 3 | 90,8 min |

Le mediane delle singole fasi non si sommano: appartengono a campioni diversi.
I tempi delle fasi includono attese e retry interni; il tempo complessivo
trascorso comprende anche i passaggi di coda fra le fasi. I tre cicli continui
non rappresentano tutti i fallimenti o le riprese. Nel campione di traduzione,
322 esiti su 426 tentativi risolti sono HTTP 503: è una misura dei tentativi
osservati, correlati fra loro, non la probabilità futura di fallimento di una lezione.

Non c'è ancora un benchmark del nuovo flusso: non si può promettere «altri
due minuti». Per un semplice scenario, cinque richieste da 20–60 secondi
farebbero 1,7–5 minuti di servizio, più rendering, coda e retry. È solo
un calcolo condizionale, non una previsione. Misurare p50/p90, attesa, tempo
attivo, token e correzioni manuali su esempi abbinati alle dispense reali.

## 6. Pilota e criteri di accettazione proposti

Prima fase locale: scegliere figure di riferimento nei tre campioni e la
dispensa della lezione pertinente. Non assumere che un PDF del corso corrisponda
esattamente a una sola registrazione. Il pilota AI con questi materiali va
avviato solo dopo aver concordato invio e budget; finora non è stato eseguito.

Confrontare pagina intera, ritaglio e collage sugli stessi casi. Annotare
manualmente figure utili, figure decorative, varianti e possibili posizioni
corrette. Misurare precisione degli inserimenti e copertura delle figure utili,
non soltanto percentuale di JSON valido. Una figura può avere più posizioni
accettabili e una figura non pertinente deve poter restare esclusa.

Soglie proposte da concordare: zero associazioni gravi errate nel pilota,
almeno 95% di proposte accettabili e 90% di copertura delle figure utili,
nessun asse o legenda essenziale tagliato. Mostrare sempre anche conteggi e
dimensione del campione: soglie raggiunte su pochi casi non provano affidabilità
generale. Se le soglie non passano, distribuire eventualmente la sola
integrazione assistita con scelta delle pagine, senza inserimento automatico.

## Stato effettivo e limiti

- Fetch riuscito, HEAD e origin/main coincidenti al controllo iniziale.
  Pull non eseguito per modifiche locali preesistenti; nessun reset o stash.
  Durante l'analisi sono comparsi altri aggiornamenti concorrenti, preservati.
- Solo ricerca e artefatti locali: nessun intervento sui binari o sulle fonti.
- Test esistenti mirati: 76 passati, 6 falliti su 82; quattro file test.
  I fallimenti sono nella conversione FFmpeg reale di `videoImport.test.ts`;
  i tre file pipeline, traduzione e import audio passano. Causa dei fallimenti
  video non isolata; non sono regressioni attribuibili a una patch di questa chat.
- Tre test dell'analizzatore storico passati; riaggregazione riproduce tempi
  e conteggi di fasi già presenti nello snapshot.
- Non eseguiti test UI della modifica futura, nuovi invii AI, benchmark di
  abbinamento, gate release o pubblicazione. Le tre voci non sono segnate completate.

Passo successivo: presentare questa valutazione, definire il pilota PDF e
completare la sincronizzazione quando il lavoro concorrente è stabilizzato;
poi implementare e collaudare le modifiche autorizzate nel perimetro concordato.
