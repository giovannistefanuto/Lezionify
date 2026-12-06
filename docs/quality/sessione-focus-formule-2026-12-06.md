# Sessione, studio esterno e formule — 6 dicembre 2026

## Mandato e stato

Nove interventi richiesti su Lezionify, senza importare nel repository le note personali allegate alla richiesta. Windows 0.13.0 pubblicata e verificata: https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.13.0. Gate completo e verifiche degli asset superati.

- Ctrl+M apre Memo sopra Sessione sia affiancata al menu sia modale dal lettore; Escape torna a Sessione. I dialoghi interni di modifica mantengono le proprie scorciatoie.
- Gli appunti sono sotto il calendario, con editor essenziale, schede e gestione raccolta in un menu. Il salvataggio resta indipendente da Memo.
- Lo storico RAG usa la prima domanda come titolo per ricerche nuove e per vecchi titoli generici; i titoli personalizzati restano invariati.
- Giorni liberi: pulsante dedicato e clic sul giorno; data/intervallo inclusivo, nome opzionale, segno viola sul calendario e riepilogo leggibile. I giorni utili includono oggi, escludono il giorno dell’esame e l’unione dei giorni senza studio. Le date reali rimangono visibili.
- Il pannello Sessione è limitato all’altezza della finestra: aprire gli appunti non elimina lo scorrimento. Scorrere mantiene focus e testo nell’editor.
- Controllo ortografico disattivato negli appunti Sessione.
- Pulsante Gemini nelle viste di lettura standard e Focus. Opzione esplicita, disattivata per default, per correggere ITA ed ENG dopo il salvataggio della traduzione. Richieste limitate alle formule KaTeX non valide, comprese quelle nelle etichette Mermaid; risposta validata prima di applicare. Copia precedente in `math_repair_backups/<id>/`, controllo della fonte e protezione dai tentativi concorrenti. Lavori interrotti ripresi all’avvio solo se l’opzione resta attiva.
- Rimosse le due righe indicate da Statistiche.
- Studio su tablet/libro: schermata dedicata e timer riducibile, corso, pausa, ripresa e stop. Un clock nel processo principale, checkpoint atomici ogni cinque secondi, registrazione per giorno nel fuso locale e recupero in pausa. Nessun tempo con app chiusa, PC sospeso o bloccato; un salto di heartbeat oltre 15 secondi interrompe il conteggio. Il lettore sospende l’accredito concorrente.

## Riproduzione e verifiche mirate

Prima delle correzioni `node tools/run_hook_regressions.cjs --december4-only` falliva con `Ctrl+M must open Memo from Sessione`. Il test RAG falliva restituendo `Nuova ricerca` anziché la domanda. Cause: guardia esplicita nella scorciatoia, gestione del livello nativo dei dialoghi e vecchio nome segnaposto riconosciuto dal servizio RAG.

Le regressioni sono ora incluse nel runner Electron e nel gate completo. `tests/integration/december6Scenarios.browser.tsx` verifica posizione e persistenza appunti, spellcheck, scorrimento con focus preservato, giorni liberi, modifica del conteggio, timer ridotto e Focus nativo, consenso AI e aggiornamento della lingua aperta. Catture locali ignorate in `local-artifacts/december6-ui/`: desktop 1440, minimo supportato Sessione 900, timer 390, temi chiaro e scuro.

`tests/unit/december6Features.test.ts`: unione intervalli e cambio ora, titoli storici, esempio `A &lt; 0`, formule valide e codice intatti, matematica Mermaid, risposte AI non valide rifiutate, pausa/riavvio del timer, mezzanotte, checkpoint interrotto e replay senza duplicati. `tests/unit/archive.test.ts`: automatismo successivo a ENG, consenso predefinito assente, backup verificati, fonti originali e lingua alternativa conservate, risultato obsoleto rifiutato. Le chiamate Gemini sono simulate: nessun materiale personale inviato e nessuna quota reale consumata nei test.

## Limiti materiali

La riparazione riguarda gli errori sintattici KaTeX, non ogni possibile errore del linguaggio Mermaid o la correttezza matematica dei contenuti. Una formula può renderizzarsi pur essendo concettualmente errata. Le copie precedenti restano locali e accessibili nella libreria.

Il timer registra studio dichiarato dall’utente: non osserva tablet, libro o attenzione. Sospensione e blocco richiedono una ripresa esplicita. Un arresto brusco può perdere gli ultimi cinque secondi non ancora salvati. Lo storico mantiene la provenienza manuale/dichiarata, distinta dall’osservazione Focus.

Firma Windows verificata: `NotSigned`. Upgrade su un Windows temporaneo, UAC e SmartScreen non collaudati. Nessuna installazione automatica sul PC personale.

## Primo gate e correzione della sincronizzazione del test

Il primo gate `release-20261206-175756` ha passato 1.071 test unitari in 101 file, 52 Python, 55 Node, controlli RAG, avvisi nativi e updater; arresto nella suite Electron sul controllo delle raccolte archiviate. L’isolamento ha fallito anche su creazione raccolta. Un ritardo sintetico di salvataggio di 350 ms riproduce lo stesso `Created collection not selected` sia sul commit precedente 0.12.2 isolato sia sui sorgenti correnti: l’attesa fissa di 250 ms leggeva prima del completamento. Nessuna modifica applicativa alle raccolte. Il test conserva tutte le asserzioni e aspetta condizioni osservabili, con limite di quattro secondi; il ritardo sintetico resta come regressione. Il gate completo è stato rieseguito con esito verde sull’impronta definitiva prima del packaging.

## Esito finale verificato

Preparazione completa `local-artifacts/release-20261206-180405/report.json`, cinque passaggi con codice zero, impronta invariata `ee8625812a58382ae6c4f00f3b828506ee07b53fbbc47e63c7f63702a40dd590`. 1.071 test unitari in 101 file, 52 Python, 55 Node, inventario, typecheck, lint senza warning, periodi Android, avvisi nativi, retrieval RAG, updater, intera suite Electron con riavvio, raccolte compilate, Sessione compilata con riavvio e PDF reali superati. Il primo fallimento è conservato nel rapporto locale precedente e descritto sopra.

Una sola build e compressione invariata. Verificati 386 file build e nove componenti del payload NSIS senza eseguire il setup, tre backup integri e assenza di artefatti personali. Le nuove funzioni sono presenti nell’ASAR finale `25bc1255381f1ae38fdaa23e08811c46ce02d866adba8bfc0f9fdc2c25f48418`. RAG confezionato con modello locale, rifiuto del modello corrotto e download pubblico esplicito tutti verdi e riferiti a questo ASAR. `verify_installer.cjs --app-update --rag` e AuditShell verdi.

Release stabile latest sul commit dei binari `c4deb558d44dbb739b15e1221725934f47dcf5d3`, verificato su origin/main. Tre asset uploaded con nomi, dimensioni e SHA256 corrispondenti; tag pubblico sullo stesso commit e manifesto anonimo identico byte per byte. Setup `353280175` byte, SHA256 `3ac395226364b10a5eda64afc055b1385e436e629dfabc50824408b6894e4155`. Dettagli degli altri asset nel documento di pubblicazione. Documenti finali aggiornati con un commit successivo senza modificare app, note della versione o binari. Archivio personale non modificato e nessuna installazione sul PC.
