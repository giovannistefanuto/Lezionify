# Esportazione, musica, archivio, Mermaid e Q&A — 30 novembre 2026

Mandato: le otto richieste della chat, con flusso unico di esportazione e
conservazione della precedente risposta Think confermati dall'utente.

| Richiesta | Implementazione | Verifica |
| --- | --- | --- |
| Esporta singola lezione | usa richiesta e lingua ricevute direttamente | scenario Electron, niente dialogo generale |
| Esportazione generale | materia, teoria/laboratorio, lingua, selezione esplicita visibile | PDF unitari, scenario preesistente aggiornato, temi e finestra stretta |
| Più download YouTube | coda FIFO in main, no duplicati, errori isolati, cancel e stop | runner sintetici, conservazione fonte, FFmpeg reale e test esistenti |
| Musica dopo chiusura | spostamento DOM che preserva lo stato, host nascosto con cleanup layout | WAV nativo Chromium, chiusura/riapertura e avanzamento del tempo |
| Caricamento archivio | indice prima, scansione dopo, statistiche non bloccanti, coalescenza scansioni | indice disponibile con scansione e statistiche ancora pendenti |
| Formule nello schema | normalizzazione dei dollari solo nelle etichette, MathML limitato | schema di politica/ritorno, DOM matematico, PNG reale, markup ostile rifiutato |
| Cerca lezioni | sotto intestazione e azioni dentro elenco | integrazione React e controllo visivo |
| Think e copia Q&A | prompt condiviso e snapshot locale prima dell'invio; risposte precedenti conservate | fallimento provider, replay identico, copia testo e singole PNG |

## Diagnosi riproducibili

`node tools/run_hook_regressions.cjs --november27-only` comprende anche i nuovi
scenari del 30 novembre, invocati dal gruppo del 27. Nessun test precedente escluso.
La prova audio usa HTMLMediaElement nativo e un WAV sintetico, senza mock di play/pause.
Con il solo componente originale da Git fallisce con
`Closing music paused native Chromium playback`; dopo il ripristino della
correzione passa. Chromium metteva in pausa il media rimosso dal documento.
Il precedente test YouTube simulava play/pause e non poteva rilevarlo.

Con il solo hook archivio originale la stessa suite fallisce con
`Saved archive is blocked by scan/stats or scan duplicated`.
L'avvio attendeva scansione e statistiche prima di togliere il caricamento;
la scansione rileggeva inoltre la durata degli audio già conosciuti.
Il test non misura la libreria personale e non attribuisce un tempo universale.
Ora i metadati sono visibili mentre scansione e statistiche restano pendenti.

Mermaid richiede delimitatori doppi per il supporto KaTeX e produce MathML
nelle etichette HTML. La validazione locale escludeva tutti i foreignObject.
Adesso sono ammessi solo contenitori e tag matematici limitati, senza risorse,
link o contenuto attivo. La fonte salvata resta invariata. La rasterizzazione
con Blob URL ha riprodotto canvas contaminato: SVG incorporato con data URL
permette il PNG della stessa derivazione senza allentare i controlli.
Riferimento: [documentazione matematica Mermaid](https://mermaid.js.org/config/math).

## Stato verifiche e distribuzione

Test mirati e scenari Electron superati durante lo sviluppo. Schermate e prove
sintetiche in `local-artifacts/november30/`, ignorato da Git.
D-0635 registra il mandato; D-0636 gli adeguamenti del renderer e dei test.
Primo gate `release-20261130-114729`: 1.998 unitari nel discovery comprendente
il checkout storico, 49 Python, 42 Node, Java, Bluetooth, RAG e updater passati.
Si ferma sul vecchio contratto export del drawer; nessun packaging.
Aspettative IT/EN aggiornate a ID e lingua correnti, mantenendo il controllo
che non venga avviata una traduzione. Schermate ricerca a 1440/1100/900 pixel,
minimo effettivo Windows. HTML sintetico ora dichiara UTF-8.
Una prova screenshot sovrapposta alla suite generale perde il focus e resta in
salvataggio: nessuna asserzione allentata; successive prove native in serie.
Secondo gate `release-20261130-115553`: 1.999 unitari e controlli precedenti
verdi, fallimento occasionale in `Generated document missing` delle raccolte.
Prova isolata con riavvio e successiva suite generale con riavvio verdi.
Diagnostica solo in caso di errore: documento persistito, lettore e comparsa
dopo lettura; nessuna asserzione ridotta o retry interno. Causa occasionale non
dimostrata; nessuna correzione applicativa attribuita alle raccolte.
Il tentativo `release-20261130-120306` si ferma al lint su quattro escape
superflui in un test Node concorrente, corretti senza alterarne i valori.
Cinque test Node di quel tool passati. D-0638 completa il contratto degli array
allegati dello snapshot: dati malformati rifiutati prima della scrittura,
conversazione valida precedente conservata. 174 test mirati verdi.
Il gate `release-20261130-120552` riproduce la collisione delle due copie
Spotify sulla porta loopback 43821: 1.998 passati, un fallimento storico.
Comando mirato con entrambe le copie: 37 passati e un fallimento sulla stessa
porta. Copia storica sola: 19 su 19 verdi. D-0639 delimita il discovery ai
95 file correnti sotto `tests/unit/`, confrontati automaticamente con la lista
Vitest: zero mancanti e zero estranei. I test storici non sono cancellati;
i due worker e tutte le asserzioni correnti restano invariati.
Nuovo gate completo e preparazione 0.10.0 da eseguire sui sorgenti definitivi.
Nessuna chiamata AI personale, download massivo, installazione personale o
nuova dipendenza. Versione MINOR per nuovi comandi Q&A, coda e flusso export.


## Preparazione finale verificata

`release-20261130-121019` ha completato il gate applicativo ma si è fermato
prima del packaging per nuovi strumenti/documenti concorrenti. Nessuna deroga
all'impronta dei sorgenti. Verificato tramite stato delle altre chat che i lavori
paralleli sono conclusi o fermati; nessun loro lavoro riavviato.

`local-artifacts/release-20261130-121645/report.json`: **complete=true**,
cinque passaggi verdi, sorgenti invariati durante l'intera preparazione.
1.016 test unitari in 95 file attuali, 49 Python, 52 Node, Java, Bluetooth,
RAG e updater; Electron con riavvio, raccolte e Sessione compilate, PDF reali.
385 file build, nove componenti NSIS e tre backup verificati.
`noPrivateArtifacts`, `featuresVerified` e `runtimeVerified` positivi.
AuditShell: Start risolve `com.lezionify.app` a Lezionify.

Setup: 353.318.593 byte, SHA256
`065a788b0af4a520b9aecc9b7026c2ef45367d9486da5eed28eac23a4c8d8b15`.
Blockmap: 363.368 byte; manifesto: 3.596 byte. ASAR:
`92f060fddbd0abcd458449b32b48dc8c2fe3b84e271b0f7760da53b5a841775e`.
Firma effettiva NotSigned. Binari conservati senza ricostruzione per l'upload.
D-0640 registra esiti e limiti: upgrade Windows temporaneo, UAC e SmartScreen
non collaudati; nessuna installazione personale.

## Pubblicazione verificata

[v0.10.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.10.0)
è pubblica e stabile latest, sul commit dei binari
`cb787e06146b127f9f5224f6ac2bda183e3a91fc`.
[CI Windows](https://github.com/giovannistefanuto/Lezionify/actions/runs/46409549327)
completamente verde su quel commit. Helper `prepare`, `publish --source-commit`
e `verify` completati: tre asset uploaded con digest API e dimensioni identici
ai locali; tag sullo SHA atteso e manifesto anonimo identico byte per byte.

Il commit documentale `e5fb628` registra soltanto la protezione locale dei PDF
comparsi dopo il commit sorgente. Non sono entrati in Git, pacchetto o upload.
Applicazione e note della versione invariate, nessuna ricostruzione dei binari.
D-0642 registra la pubblicazione. Audio e dati personali invariati; nessuna
installazione o modifica del lavoro AI già in corso nell'app personale.
