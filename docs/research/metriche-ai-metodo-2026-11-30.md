# Metodo per le metriche AI dai log locali

Data: 30 novembre 2026. Sola analisi di codice e telemetria locale; nessuna richiesta ai provider.

## Unità di conteggio

- **Tentativo fisico osservato:** un evento `gemini_request_result`. Il relativo `gemini_request_attempt` è l'inizio dello stesso tentativo: non sommare i due. `durationMs` misura il tempo della chiamata, inclusa l'eventuale validazione eseguita dal callback. Fonti: [inizio e risultato](../../electron/main/ai/geminiRequestManager.ts#L670).
- **503 registrato:** risultato con `statusCode === 503`; riportarlo separatamente da `errorCategory === 'service_unavailable'`. La categoria comprende anche HTTP 500, 502 e 504; inoltre il normalizzatore può attribuire 503 per default a un messaggio di indisponibilità senza codice HTTP. È quindi un codice normalizzato dal client, non sempre una risposta HTTP certificata. Fonte: [normalizzazione](../../electron/main/ai/geminiErrors.ts#L259).
- **Richiesta logica:** un'esecuzione di `execute()`, dal suo accodamento al `gemini_request_summary`, con retry e fallback. Il riepilogo usa `physicalRequests` e include coda, attese e sospensioni: `durationMs` parte prima dell'accodamento. Fonte: [riepilogo](../../electron/main/ai/geminiRequestManager.ts#L219), [ciclo e coda](../../electron/main/ai/geminiRequestManager.ts#L377).
- **Esigenza dell'utente:** una richiesta logica può produrre molti tentativi. Riportare sia `503 / risultati fisici`, sia `richieste logiche con almeno un 503 / richieste logiche osservate`; la seconda misura quanto spesso l'errore interferisce con un lavoro richiesto, anche quando quel lavoro riesce infine. Per il secondo rapporto dichiarare se il denominatore comprende richieste ancora aperte.

## Ricostruzione robusta

Deduplicare le righe per `id` del log. Usare gli eventi strutturati in `details`, non contare le menzioni testuali di 503: rotazione chiave, fallback e riepilogo descrivono nuovamente lo stesso errore. Una chiave saltata non è una richiesta inviata. Un evento `gemini_attempt_timeout` e il successivo risultato `timeout` appartengono allo stesso tentativo.

Non raggruppare ciecamente solo per `requestId` e numero di tentativo. Lo stesso lavoro può essere rieseguito; la preemption del background riaccoda lo stesso oggetto, conserva la telemetria cumulativa, ma riavvia `runLogicalRequest` e il suo contatore locale. Ricostruire episodi in ordine temporale delimitati dagli eventi di accodamento e riepilogo; distinguere più inizi di coda nello stesso episodio. Fonti: [preemption](../../electron/main/ai/geminiRequestManager.ts#L409), [contatori](../../electron/main/ai/geminiRequestManager.ts#L655).

Un inizio senza risultato è aperto o troncato dal log: non attribuirgli successo o errore. Presentare separatamente tale conteggio e la copertura temporale dei dati disponibili. Una chiusura dell'app può lasciare richieste aperte; all'avvio la pipeline converte i task in esecuzione in pendenti e si mette in pausa. Fonte: [ripristino](../../electron/main/ai/archivePipeline.ts#L191).

## Tempi di lezione

Gli eventi `archive-pipeline` strutturati identificano `lectureId`, `stage`, inizio (`jobId`) ed esito. Gli inizi usano `jobId = runId:stage:lectureId`, le conclusioni non riportano `runId`: associare ogni conclusione all'ultimo inizio aperto della stessa lezione e fase. Gli stati `skipped` e `blocked` non implicano un lavoro realmente eseguito. Fonti: [inizio fase](../../electron/main/ai/archivePipeline.ts#L585), [conclusione](../../electron/main/ai/archivePipeline.ts#L682).

Calcolare separatamente trascrizione, dispensa italiana e traduzione. Il tempo **da audio a ITA** va dal primo inizio trascrizione alla conclusione positiva delle note; **da audio a ITA+ENG** termina alla conclusione positiva della traduzione. Per una misura confrontabile richiedere tutte le fasi effettivamente osservate nello stesso episodio, senza mescolare lezioni già trascritte o note riusate. La pipeline esegue tutte le lezioni di una fase prima di passare alla fase successiva: il tempo totale di una lezione in un lotto può includere attese per le altre. Fonte: [ordine fasi](../../electron/main/ai/archivePipeline.ts#L476).

Riportare numerosità, media, mediana, p90 e massimo, oltre agli episodi aperti/falliti esclusi dai tempi di completamento. La media dei soli successi tende a sottostimare l'esperienza totale quando i lavori lenti non sono ancora finiti. Non trasformare il rapporto tentativi/tempo di calendario in un tasso di indisponibilità continuo: fuori dalle richieste non esistono sonde. Non stimare una probabilità universale del provider dai log personali, né assumere indipendenza tra retry ravvicinati.

La traduzione usa più richieste logiche a blocchi, seguite da validazione e un eventuale passaggio di riparazione: un blocco ricevuto o il 100% dei blocchi non certifica da solo il salvataggio finale ENG. Fonte: [traduzione e verifica finale](../../electron/main/ai/translationDocument.ts#L128).
