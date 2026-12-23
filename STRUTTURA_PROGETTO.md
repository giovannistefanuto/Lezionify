# Struttura del progetto

## Stato attuale

Windows 0.26.0 (23 dicembre 2026): aggiunto il grafico a linea interattivo
**Andamento dello studio** in `src/components/StudyTrendChart.tsx`
(`studyTrendChart.css`) e la logica pura in `src/utils/studyTrendChart.ts`,
integrato in cima ad *Approfondimenti, Grafici e Storico* in `Dashboard.tsx`
e collegato al click a `StudyDayTimeline.tsx` (inclusa sincronizzazione del
filtro corso e rispetto di `prefers-reduced-motion`). `shared/archive.ts` ed
`electron/main/archive.ts` espongono `dailyCourseHistory` (opzionale,
retrocompatibile, filtrato sui corsi attivi). Supporta intervalli `30 gg`,
`2 mesi`, `3 mesi`, `6 mesi`, `Tutto`, medie mobili `1/3/5/10 gg` con traccia
giornaliera di sfondo, scala Y dinamica sul picco e preferenze solo in memoria
di sessione (default `30 gg` + `3 gg` a ogni riavvio). Collaudi in
`tests/unit/studyTrendChart.test.ts` e
`tests/integration/studyTrendScenarios.browser.tsx` (`--study-trend-only`).

Windows 0.25.0 (16 dicembre 2026): `shared/technicalGlossary.ts` e
`LocalDictionaryService` integrano un glossario tecnico locale CS/ML/RL nei
dizionari EN ↔ IT senza alterare i file FreeDict/WikDict e con rilevamento
automatico della direzione (voce 7). `shared/offlineTranslation.ts` estende la
protezione alle espressioni matematiche e indicizzazioni non delimitate come
`f(x)`, `Q(s, a)`, `O(n log n)`, `TD(0)` e `policy[state]`. `LectureDrawer.tsx`
attiva l'intercettazione nativa `before-input-event` di `Ctrl+L` anche nella
lettura ordinaria della dispensa (voce 33).

Windows 0.24.0 pubblicata e verificata il 15 dicembre 2026, commit dei binari
`24ea97b2577395c45855affd8af88fb247eb485d`. `electron.vite.config.ts` incorpora
le note numeriche in `docs/releases/` per la ricerca offline in `AppUpdates`.
`gemini.ts` costruisce il calendario della lezione a partire da `recordedAt`.
`PdfExportDocument` prepara le dispense in un portale React separato dal DOM
visibile fino al completamento dei diagrammi. `markdownMath.ts` normalizza
le formule isolate con doppi dollari anche su una sola riga.

Windows 0.23.0 pubblicata e verificata il 14 dicembre (D-0706–D-0708),
commit dei binari `8099ec1e84d91369e2e319facc20d8a2c857aae4`: `MemoImages` archivia PNG locali e prepara clipboard
con Memo.txt e file numerati; `useQuickCapture` e `QuickCaptureOverlay` gestiscono
incolla, riferimenti, miniature e copia per gruppo. I contratti Memo estesi
restano in `shared/archive.ts`; `shared/quickCapture.ts` possiede il testo comune
per copia renderer/main. `useStudyEstimate.remaining` conserva l’ultima stima
valida per il nuovo riquadro di `FocusLockModal`. Prove e limiti in
[Memo immagini e Focus Lock](docs/quality/memo-immagini-focus-lock-2026-12-14.md).


Windows 0.22.0 pubblicata e verificata il 14 dicembre (D-0702–D-0705),
commit dei binari `5621651c3423e5eebe49425cdb64fd5e68d3f791`: `ExternalStudy` separa Timer e Aggiungi minuti,
`overlayHost` ospita traduttore e impostazioni nel top layer nativo. `StudyGoalControl`
e `studyGoal` aggiungono traguardi locali per lezione, condivisi tra anteprima e
Focus, riga nella dispensa, storico e completamento su 30 secondi accreditati.
`paragraphEstimate` e `paragraphObservation` estendono il modello esistente con
un correttivo lessicale locale limitato e validato per lezione. Collaudi dedicati:
`studyGoalsAndLexical.test.ts`, `studyGoalsScenarios.browser.tsx` (runner completo
oppure `node tools/run_hook_regressions.cjs --study-goals-only`).


Windows 0.20.0 pubblicata e verificata il 10 dicembre (D-0697–D-0698), commit dei
binari `53c0d6e7a249aa05621df14e3a8f025060d7582f`: 24 nuove frasi di attrito copia Memo
in `src/utils/copyGuard.ts` focalizzate sul non distrarsi su ChatGPT/Antigravity invece di
studiare; ri-conferma automatica in `SessionWorkspace.updatePlan` su piano unico già
confermato per tenere sincronizzate le date appelli tra Sessione e Statistiche, con
avviso diretto in `Dashboard.tsx` in presenza di modifiche in bozza non confermate.

Windows 0.19.0 pubblicata e verificata il 10 dicembre (D-0695–D-0696), commit dei
binari `b2ffac9ed1cee77e6d28fdfbbe8ffa1b0dcee7ec`: `AppUpdateHomeBanner` fissato in
alto (`position: fixed`, allineato rispetto alla sidebar); `ExternalStudyTimer` ed
`ExternalStudy.tsx` continui in wall-clock durante sospensione/blocco PC con tetto
di sicurezza di 6 ore e avviso di conferma/scarto al risveglio (`confirm-suspend` /
`discard-suspend`); blocco universale dello scroll del documento e `overscroll-behavior:
contain` per tutte le schede, dialoghi e drawer sovrapposti (inclusi stack annidati);
cache giornaliera in `StudyHistory.concentrationRecord` e ricalcolo parallelo in
background con debounce e push IPC `archive:stats-updated` in `ArchiveService`, `App.tsx`
e `Dashboard.tsx` (test in `tests/unit/statsBackgroundRefresh.test.ts`).

Windows 0.18.0 pubblicata e verificata il 10 dicembre (D-0690–D-0694), commit dei
binari `62e22bc9db0147a94f4c8da9edda472063f8d1dd`: risolti 19 difetti
dell'orologio *Studio Offline* (`ExternalStudyTimer` ed `ExternalStudy.tsx` con
clock monotonico, azzeramento completo, polling adattivo, quarantena checkpoint
corrotti e test in `tests/unit/externalStudy.test.ts`); aggiunta sezione
*Aggiungi da YouTube* in `YoutubeLibrary` con parser condiviso, copertina/titolo
oEmbed con fallback offline, persistenza in `youtube-audio/custom-compilations.json`,
download MP3 locale e rimozione; voce 175 con 24 nuove frasi diversificate e
selezione anti-ripetizione in `src/utils/copyGuard.ts` (`pickCopyPhrase` /
`selectCopyPhrase`); voce 174 con audit completo dei test, integrazione di
`test:ipad-export` in `npm run check` e CI, allineamento CI di
`test:device-notices` e `test:android-periods`, e guardia
`unreferencedBrowserFiles` in `tools/audit_test_inventory.cjs`.

Windows 0.17.0 pubblicata e verificata il 9 dicembre (D-0687–D-0689), commit dei
binari `e18be612d9a0f4150a40dcf7589348f071ceb9d9`: Sidebar attività
compatta 2×2 (`Audio`, `Offline`, `Chiedi`) con icone SVG uniformi; `ArchivePipelinePanel`
riorganizzato senza duplicazioni del file in corso, doppio conteggio o avvisi incoerenti;
`ResumeStudyCard` semplificato al solo pulsante `Ritorna in focus` e metadati essenziali;
`PdfExportService` / `PdfExportDialog` con eventi IPC `archive:pdf-export-progress` e barra
di avanzamento animata per fase; `AppUpdateService` con polling silenzioso ogni 60 secondi e
`AppUpdateHomeBanner` compatto in alto visibile solo sulla Home con `Leggi di più`, `Scarica`,
stato `Sto scaricando`, `Installa ora` e `Dopo` (silenziamento giornaliero locale in
`src/utils/updateSnooze.ts`).

Windows 0.16.0 pubblicata e verificata il 9 dicembre (D-0679–D-0685): attuazione delle raccomandazioni
C01–C13 della review prodotto Antigravity post 0.14.0/0.15.0, con ripresa per
corso, consenso audio esplicito, pipeline per corso, riferimento dispense in
Ripasso e correzioni di Sessione, Memo, Escape, Q&A e Impostazioni.
Comportamenti, prove e limiti: [audit prodotto](docs/quality/audit-prodotto-2026-12-09.md).
`tests/integration/productAuditScenarios.browser.tsx` aggiunge regressioni React
reali incluse nel runner completo e richiamabili con `--product-audit-only`.


`sessionCalendarSummary.ts` deriva segmenti continui degli impegni per settimana
ed i giorni utili dopo l’appello precedente; `SessionCalendar` e `Sidebar`
recepiscono le tre aggiunte richieste prima della pubblicazione.

Windows 0.15.0 pubblicata e verificata l'8 dicembre, commit dei binari
`a3af57ab296f6afa2933aa130ede2d46a1126b72` (priorità 6–10
di [priorita-ux-ui-2026-12-08.md](docs/quality/priorita-ux-ui-2026-12-08.md),
completando tutte le dieci voci): `src/utils/archivePipelineSummary.ts` e
`ArchivePipelinePanel.tsx` mostrano azioni e lezioni pronte/da controllare prima
dei dettagli tecnici per fase, disambiguando esiti e controlli coda.
`CourseChat.tsx` separa `Aggiungi materiale` + `Scatola esami`, `Materiali da
controllare` condizionale, `Materiali pronti` e la sezione collassabile `Indice,
derivazioni, spazio e numerazione avanzata`. `SettingsModal.tsx` e
`StudyEstimateSettings.tsx` suddividono `Generali` in `AI e Chiavi`, `Studio`,
`Dispositivi e sync` e `Avvisi e App` con badge espliciti «Salva subito» vs
«Richiede Salva Impostazioni». `shared/archive.ts` (`StudySourceTotals`),
`electron/main/archive.ts` (`getStudyAnalytics`) e `Dashboard.tsx` distinguono
`Registrato in Focus`, `Dichiarato · Tablet / libro` e `Dichiarato · Manuale`
promuovendo decisioni e avanzamento corsi prima degli approfondimenti.
`VideoImportModal`, `AudioImportModal`, `PdfExportDialog` e
`CourseManagementModal` adottano un corpo scrollabile con footer d'azione stabile.

Windows 0.14.0 pubblicata e verificata l'8 dicembre, commit dei binari
`439846745e53029588a38924901b106c135207ac` (prime cinque
priorità di [priorita-ux-ui-2026-12-08.md](docs/quality/priorita-ux-ui-2026-12-08.md)):
`src/utils/lectureRowStatus.ts` e `LectureList.tsx` separano materialmente
completezza dispensa (`IT/ENG`, `IT` + `ENG mancante`, `TXT`, `Audio`) dallo
stato di studio (`Da studiare`, `In corso`, `Studiata`), preservando tooltip e
`aria-label`. `src/utils/lastStudy.ts`, `ResumeStudyCard.tsx` e `App.tsx`
aggiungono «Riprendi lo studio» nella Home con persistenza LRU locale e accesso
diretto nella lingua e nel punto lasciati (Drawer o Focus). `FocusSecondaryMenu.tsx`
alleggerisce Focus spostando esportazione PDF, rigenerazione sezione, correzione
formule e aggiornamento ENG nel menu `Altro ▾`, mentre `FocusPdfViewer`,
`FocusWorkspace` e `QnaSidebar` etichettano chiaramente i tre zoom indipendenti
(`Slide`, `Dispensa`, `Zoom Q&A`) rimuovendo la percentuale duplicata in top bar.
`Sidebar.tsx` riorganizza la navigazione per attività promuovendo `Tablet / libro`,
`Ripasso` e `Consulta il corso` in primo livello (anche in sidebar compressa).
`SessionWorkspace`, `SessionCourseEditor`, `SessionSettingsForm` ed
`editSessionDraft.ts` introducono `+ Aggiungi esame` immediato con selezione
automatica, `Salva e conferma`, progressive disclosure e «Non sostenere in questa
sessione» (`pathId: null`).

Correzioni sorgenti dell'8 dicembre incluse nella 0.14.0: `ExternalStudy`
aggiunge X con conferma salva/elimina e annullamento della sessione corrente.
`ExternalStudyTimer` conserva gli ID eliminati nel checkpoint per completare
la rimozione dallo storico anche al riavvio. `useQuickCapture` e il portale
Memo di `App` permettono Ctrl+M anche nei dialoghi secondari di Sessione e
nel Focus tablet/libro. Prove e comportamento:
[chiusura tablet e Memo](docs/quality/tablet-memo-2026-12-08.md).

Windows 0.13.0 pubblicata e verificata il 6 dicembre, commit dei binari
`c4deb558d44dbb739b15e1221725934f47dcf5d3`: `SessionDaysOff` e
`shared/sessionStudyDays.ts` rendono espliciti giorni senza studio e conteggio
utile. `SessionNotes` vive sotto il calendario, con scorrimento del workspace
limitato alla finestra; Memo raggiunge anche il livello nativo del dialogo.
`courseThreadTitle` ricostruisce i titoli generici dalle domande.
`ExternalStudyTimer` possiede il clock principale e il checkpoint locale
`external-study.json`, con accrediti dichiarati in `study_sessions.json`;
`ExternalStudy` offre vista Focus nativa e controllo ridotto.
`ai/mathRepair.ts`, `GeminiService.repairMath` e `ArchiveService.repairLectureMath`
validano e sostituiscono soltanto formule non valide, con copie precedenti in
`math_repair_backups/`. `MathRepair` espone azione e automatismo espliciti dopo ENG.
Prove e limiti: [Sessione, Focus e formule](docs/quality/sessione-focus-formule-2026-12-06.md).


Windows 0.12.2 pubblicata e verificata il 4 dicembre: `LectureRecovery` espone esito
note esame e avanzamento ENG; `ArchiveService.retryExamNotes` recupera la sola
estrazione, `translationDocument` salva sezioni validate tramite `AiJobStore`
e le riusa solo sulla stessa fonte. `InternetConnection` possiede la soglia
continua di tre minuti, `deviceNotices` esegue sonde HTTPS e riusa gli avvisi.
`Sidebar`, `menuNavigation` e `App` sostituiscono le sezioni del menu;
`useModalFocus` conserva accessibile la navigazione dei workspace principali.
`SessionNotes` e `useQuickCapture('session')` salvano schede indipendenti in
`session-notes.json`, via IPC dedicato e storage atomico. Il grafico settimanale
usa il massimo dello storico dei corsi attivi. `bluetoothProbe` enumera radio
con handle espliciti; `screenshotSource` limita il ritaglio opzionale a otto secondi
prima del fallback nativo. Il runner Electron usa la sola uscita audio di prova
di Chromium, conservando decoder ed eventi nativi. Prove e limiti:
[recupero e Sessione](docs/quality/recupero-sessione-2026-12-04.md).

Interventi del 3 dicembre preparati per Windows 0.12.1:
`courseRagContext.ts`, `courseRagIndex.ts`, `shared/courseRag.ts`, `courseRag.ts`,
`courseRagCompletion.ts` ed `electron/main/index.ts` ampliano la finestra di contesto
RAG a 36 passaggi / 80.000 caratteri (fino a 10 per fonte), bilanciano la diversità
`courseWide` per non disperdere gli slot sulle sole fonti marginali, estendono
`get_passage` e separano la stesura finale della risposta in Markdown libero (`text/plain`)
con `thinkingConfig` attivo su guide complete, panoramiche e confronti.

Interventi del 3 dicembre preparati per Windows 0.12.0:
`shared/reminders.ts` (`pruneConcludedReminders`) e `ArchiveService.pruneConcludedReminders`
rimuovono all'avvio dell'app timer e sveglie già conclusi o scaduti conservando attivi e in pausa.
`LectureList.tsx` nasconde a riposo la dicitura ridondante accanto a `Elabora archivio`.
`FocusScreenshotService.save` scrive direttamente il `.png` nella cartella Foto di iCloud
senza `.tmp` intermedi. `courseRagQuery.ts` e `courseRag.ts` estendono il recupero fino a 24
passaggi e il riconoscimento di panoramiche/guide complete (inclusi progetti e scadenze).
`shared/pdfExamNotes.ts`, `shared/pdfExport.ts`, `pdfExport.ts`, `gemini.ts` (`consolidateExamNotes`),
`PdfExportDialog.tsx` e `PdfExportDocument.tsx` aggiungono il filtro `examNotesMode`
(includi, escludi, accorpa con Gemini a fine PDF). `shared/mobileStatistics.ts`
(`mobileProcessingSyncKey`) ed `electron/main/index.ts` sincronizzano `MobileCompanionService`
ad ogni cambio di stato o avanzamento di trascrizione, dispensa ITA e traduzione ENG.

Interventi del 1° dicembre preparati per Windows 0.11.0 e Android 0.3.0:
`shared/audioFormats.ts`, `audioProbe.ts` (`probeAudioFile`, `transcodeToPlayableMp3`)
e `FileStorageService.playbackCacheDirectory` estendono importazione, durata,
riproduzione e trascrizione a tutti i formati audio decodificabili da FFmpeg
conservando sempre il file originale intatto. I prompt Mermaid in `gemini.ts`
richiedono e preservano `$...$` nelle etichette matematiche. `LectureDrawer`,
`MarkdownViewer` (`extractSelectionOffsets`) e `useHighlights` evidenziano o
sottolineano subito il testo già selezionato all'attivazione dello strumento.
`useQna` e `QnaSidebar` espongono il pulsante **Annulla** durante la generazione,
ripristinando la bozza senza errore e senza lasciare domande incomplete su disco.
`paragraphEstimate.ts` (`localDocumentPace`) applica un adattamento EWMA limitato
sul rapporto osservato/atteso nella lezione corrente. `MobileStatistics.processing`,
`MobileCompanionService.setProcessingEnabled` e il nuovo widget Android
`ProcessingWidget`/`ProcessingContent`/`ProcessingActivity` (`android-companion/`
0.3.0, codice 5, verificato in emulatore) sincronizzano opzionalmente stato,
durata e conteggi delle fasi della pipeline.

Windows 0.10.0 pubblicata e verificata il 30 novembre: esportazione diretta
per lezione e dialogo unico filtrabile (`PdfExportDialog`, selezione esplicita
anche fra corsi), coda sequenziale in `YoutubeAudioService`, lettore locale
parcheggiato nel documento fuori dalla scheda Musica e caricamento immediato
dei metadati dell'archivio con scansione in background. La ricerca vive sotto
l'intestazione dell'elenco. `shared/qnaPrompt.ts` possiede il prompt comune a
provider e copia; i messaggi conservano lo snapshot locale per Think e copia
anche dopo errori. Mermaid normalizza la matematica nelle etichette e accetta
solo il markup MathML limitato del renderer; PNG con SVG incorporato.
La configurazione `vitest.config.ts` scopre tutti i test correnti sotto
`tests/unit/`, evitando doppie esecuzioni dai worktree storici negli artefatti.
Stato e prove: [interventi del 30 novembre](docs/quality/esportazione-musica-qna-2026-11-30.md).


La 0.9.0, pubblicata e verificata il 27 novembre, aggiunge la conferma dei metadati audio
(`shared/audioImport.ts`, `AudioImportModal`, sessione temporanea in `ArchiveService`)
prima dell'eventuale elaborazione automatica. `documentStudyEstimate.ts` espone
la previsione accanto alla lunghezza fuori da Full Focus. Il tempo delle lezioni
completate include le riletture, con dicitura esplicita in Info.
`FocusScreenshotService`, `FocusScreenshotButton` e `screenshotSource.ts`
possiedono cattura congelata, selezione e salvataggio PNG nella destinazione
Foto di iCloud esistente; `FocusPdfViewer` registra il ritaglio da PDF ad alta
risoluzione. Rimossa la diagnostica periodica dei tempi in `usbDetector.ts`.
Uso e limiti nelle [note 0.9.0](docs/releases/0.9.0.md); diagnosi e collaudi in
[studio, importazione e screenshot](docs/quality/studio-import-screenshot-2026-11-27.md).


`skills/lezionify-lavoro-autonomo/` traduce le richieste operative di modifica
in un lavoro circoscritto fino alla release Windows verificata. Il rimando in
`AGENTS.md` ne assicura l'uso nel progetto; esempi, sola analisi e `LISTA_ORDINE`
mantengono il proprio perimetro. La procedura di pubblicazione resta nella
skill `skills/lezionify-release/`.

Il download YouTube locale è implementato nel checkout (D-0617), ancora non
distribuito: `YoutubeAudioService` e `shared/youtubeAudio.ts` possiedono acquisizione,
fonti, MP3 verificati e IPC; `useYoutubeAudio` e `youtubePlayback` collegano azioni
e lettore persistente in `YoutubeLibrary`. Binari fissati in
`resources/youtube-tools/manifest.json`, preparazione e verifica in `tools/` e
extraResources nel packaging. Nessuna dipendenza npm; nessun installer rigenerato.
[Uso](docs/product/youtube-locale.md) e [collaudi](docs/quality/youtube-locale-2026-11-25.md).


La ricerca del 25 novembre su [YouTube e MP3](docs/research/youtube-mp3-librerie-2026-11-25.md)
confronta gli strumenti di estrazione con la conversione FFmpeg già disponibile.
La ricerca documentale ha preceduto l’implementazione e i collaudi descritti sopra.


Le tre richieste del 25 novembre sono implementate nel checkout, senza avviare
la release Windows: `examPace.ts` include gli slot futuri e mantiene il rapporto giornaliero
fino a quattro decimali; `LectureStudyTime` espone il totale effettivo in Info.
Il campo opzionale `MobileStatistics.memo`, il consenso nelle Impostazioni e
`MemoWidget`/`MemoContent`/`MemoActivity` estendono il collegamento cifrato Android
alla consultazione dei gruppi. `MemoListService` copre Android precedenti a 12;
`tools/test_android_memo.ps1` esegue la fixture solo in emulatore.
Android 0.2.0 (codice 4) è stato successivamente compilato su richiesta per
installazione differita, con firma compatibile con 0.1.2 e APK negli artefatti
locali; nessuna pubblicazione o installazione personale. La build Android e
la fixture derivano la versione da `app/build.gradle`.
Uso, limiti e verifiche: [ritmo, studio e Memo](docs/quality/ritmo-studio-memo-2026-11-25.md).


La 0.7.0, pubblicata e verificata il 24 novembre, completa le sole richieste
di navigazione, ricerca e statistiche concordate. `ArchiveSearch` possiede il campo sopra l’elenco; comando laterale
e Ctrl+K aprono la stessa vista. `KeyboardShortcuts` documenta le combinazioni
nelle Impostazioni; `src/utils/examPace.ts` evita ritmi non nulli arrotondati a zero.
Il calendario affiancato alla barra usa un dialogo non modale, mentre editor
e Full Focus conservano la protezione modale. Sessione conserva localmente la
scelta di vista. Riepilogo archivio compatto e testi dello studio rivisti.
Piano di verifica: [navigazione e statistiche](docs/quality/navigazione-statistiche-2026-11-24.md).

La 0.6.0, pubblicata e verificata il 23 novembre, aggiunge avvisi Bluetooth in entrambe le direzioni e durata di due
secondi, Pausa nella fila di Sessione e recupero automatico Q&A con sostituzione
esplicita dei frammenti via IPC. `electron/main/ai/keyUsage.ts` conserva
identificativi SHA256 ed esiti in `library/key-usage.json`, finestra mobile di
30 giorni; il manager bilancia le richieste e le Impostazioni mostrano i conteggi.
Contratto pubblico in `shared/keyUsage.ts`. Collaudi, asset e limiti:
[avvisi, chiavi e Q&A](docs/quality/avvisi-chiavi-qna-2026-11-23.md).

Il pilota separato `tools/prepare_mistral_qna.py` e `tools/mistral_qna_test.mjs`
confronta cinque Q&A Gemini storici con Mistral Large 4. Snapshot e risultati
personali restano in `local-artifacts/qna-benchmark/mistral-five-20261123/`,
esclusi da Git; chiave in `.env.mistral-test`. Non cambia i provider dell'app.
Protocollo: [pilota Mistral](docs/research/mistral-qna-pilota-2026-11-23.md).

La 0.5.0, pubblicata e verificata il 23 novembre, aggiunge coda cancellabile e priorità Q&A: `ArchivePipeline.clear()`
propaga AbortSignal e drena le scritture; il manager Gemini interrompe e
riaccoda il background con tre minuti di quiete. L'updater prepara i salvataggi,
congela nuovi IPC e arresta i servizi prima del passaggio NSIS.
`useUpdateSave.ts` collega gli editor al registro di preparazione;
`useRestartDraft.ts` conserva le bozze Sessione senza confermarle e recupera
bozze ripristinabili. `StudyPeriods.java` ricalcola i periodi Android dalla cache
sulla data corrente; test Java nel gate tramite `tools/test_android_periods.cjs`.
Uso, prove e limiti: [coda, Q&A e widget](docs/quality/coda-qna-widget-2026-11-23.md).


La 0.4.0, pubblicata e verificata il 20 novembre, aggiunge pausa dalla Home (`HomePause`), record nelle Statistiche
(`shared/studyRecords.ts`, `StudyRecords`) e avvisi silenziosi di connessione.
`electron/main/deviceNotices.ts` usa `bluetoothProbe.ts` per connessioni Win32
classiche e powerMonitor per alimentazione; preferenze locali, IPC e portale
fullscreen vivono in `shared/deviceNotices.ts` e `DeviceNotices`.
`languageShortcut.ts` consegna Ctrl+L al renderer prima dei default Chromium
in Full Focus. La policy Q&A rispetta il modello scelto e distingue livelli e
budget thinking. Ricerca, prove e verifica personale Ctrl+L residua in
[studio e connessioni](docs/quality/studio-connessioni-2026-11-20.md).

La correzione Windows 0.3.2, pubblicata e verificata il 19 novembre, separa l'identita di sviluppo da quella NSIS in
`electron/main/windowsIdentity.ts`. Vite include l'icona BrowserWindow nella
build main. `tools/verify_windows_identity.ps1` controlla metadati e icona EXE,
verifica Start e permette il recupero selettivo dei collegamenti in conflitto.
Gate, verifica installer e CI controllano le risorse; diagnosi e collaudi in
[identita Windows](docs/quality/identita-windows-2026-11-19.md) e nella skill release.

La 0.3.1, pubblicata e verificata il 19 novembre, migliora la lettura delle dispense e del Q&A.
`src/hooks/useStudyPreview.ts` consulta il modello dei paragrafi senza
accreditare tempo fuori Full Focus; `InlineMathTitle.tsx` rende le formule
nei titoli. `shared/qnaModelPolicy.ts` alimenta modello/Think previsti e i
metadati effettivi delle nuove risposte. Le regressioni in Electron coprono
opzioni richiudibili, ripristino delle slide, zoom al 5% e previsione ordinaria.
La calibrazione statistica personale resta aperta per dati insufficienti.

Sessione locale integra calendario da muro, bozze e piani confermati,
esiti e proposta deterministica di spaziatura. `shared/sessione.ts`
definisce contratti e proiezione degli appelli, `electron/main/sessioneStore.ts`
possiede mutazioni e archivio `library/sessione.json`, e la vista vive in
`src/components/sessione/`. Dashboard e promemoria leggono la stessa
proiezione. La proposta usa un worker locale e il tracciamento dello studio
registra l'esclusione dedicata. I collaudi `npm run test:sessione` fanno
parte del gate dopo la build. Per comportamento e verifiche, vedi
[Sessione locale](docs/product/sessione-verifica-tecnica.md).
Distribuita il 18 novembre come Lezionify 0.3.0. Il feed pubblico coincide con
la build collaudata e comprende installer, blockmap e manifesto. Hash e limiti
sono nella [procedura aggiornamenti Windows](docs/publishing/aggiornamenti-windows.md).

Il widget Android 0.1.1 adotta il design Marea (D-0569). Le risorse in
`android-companion/app/src/main/res/` definiscono la palette chiara e scura
e il layout ridimensionabile. `StatisticsStore` calcola tempi e lezioni
rimanenti dalla cache condivisa. `StatisticsWidget` mostra il totale nei due
formati e il dettaglio di fino a tre corsi nel formato esteso. Uso e collaudi
sono nella [guida Android](docs/product/statistiche-android.md).

Setup locale 0.2.5 preparato per l'integrazione Android: gate completo con
941 test unitari, 49 Python, 41 Node, updater, Electron, raccolte e PDF; build
unica confrontata con 382 file e nove componenti NSIS. SHA256 setup
`91f8e02b8998b6f6082c203ebffd558c6664924788697c4b4add3dcdf56acdd6`;
tre backup verificati, nessun artefatto personale, firma assente. Setup eseguito
con app chiusa, uscita 0 e Windows rileva 0.2.5. Nessuna Release binaria
pubblicata. L'utente ha attivato il collegamento e confermato statistiche reali.

Avviata la base indipendente per il widget Android: `shared/mobileStatistics.ts`
definisce lo snapshot minimo, `electron/main/mobileStatisticsCrypto.ts` cifra con
AES-GCM e `android-companion/crypto/MobileCrypto.java` decifra lo stesso formato.
Test sintetici in `tests/unit/mobileStatistics.test.ts` e
`tests/android/MobileCryptoInterop.java`. `android-companion/` contiene una
prima app e widget Android di prova, compilati e avviati su Android 15: il widget
usa cache e aggiornamenti periodici e l'abbinamento accetta un codice manuale.
Il telefono conferma aggiornamento riuscito dopo l'abbinamento reale.

I moduli `mobilePairing.ts`,
`mobileSecureConfig.ts` e `mobileGithubPublisher.ts` gestiscono generazione
codice, protezione credenziali, cifratura e revisioni GitHub. Sono collegati
tramite `mobileCompanion.ts` e IPC alla sezione Impostazioni;
sincronizzazione esplicitamente attivabile e periodica solo con app in uso.
Il repository dati `giovannistefanuto/lezionify-statistiche` e' stato creato;
un riepilogo sintetico cifrato e' stato mostrato nell'app e nel widget Android.
Dopo l'attivazione esplicita e' stato pubblicato un riepilogo personale cifrato;
l'utente ne conferma la visualizzazione. Istruzioni in
`docs/product/statistiche-android.md`; nessun valore personale registrato qui.

La preparazione locale delle release usa `tools/prepare_release.py` tramite
`npm run release:local`: backup verificato, profilo completo o UI ristretto,
build unica, packaging e verifica asset con log e tempi locali. Il workflow
GitHub riusa anch'esso la build del gate. Compressione invariata; criteri nella
procedura Windows e nella skill `skills/lezionify-release/`.

Il 17 novembre la release 0.2.4 riduce le miniature delle slide attive nel Q&A
per dare spazio alla risposta, mantenendo ingrandimento e rimozione (D-0553).
Gate completo e asset pubblici verificati; note e limiti in
`docs/releases/0.2.4.md` e `docs/publishing/aggiornamenti-windows.md`.

Il 17 novembre viene pubblicata la 0.2.3 per le richieste 152–156:
ricerca per pertinenza o data, ragionamento Q&A esplicito, traduzione accreditata
come attività distinta e pannelli timer/musica esclusi dal tempo di studio.
`shared/examReminders.ts` definisce cadenza e piano per calendario locale;
`electron/main/examReminders.ts` conserva ricevute e messaggi nel registro
locale `library/exam-reminders.json`. Main/preload espongono lettura/conferma
e il main esegue controlli periodici con notifiche silenziose. `ExamReminders`
mostra gli avvisi nell'app e Gestione corsi permette di configurare la cadenza.
Prove, casi limite e limiti in
[richieste-studio-2026-11-17](docs/quality/richieste-studio-2026-11-17.md).

La versione 0.2.2 e' pubblicata con le raccolte Altro. La skill versionata
`skills/lezionify-release/` raccoglie il flusso Windows completo, la diagnosi
dei problemi della pubblicazione e un helper Python senza dipendenze aggiuntive
per bozza, upload riprendibile e verifica pubblica. `AGENTS.md` ne richiede l'uso;
la copia installata nelle skill utente deriva da questa fonte. I test offline
del trasporto sono in `tests/python/test_release_skill.py`.

Il 16 novembre viene implementata la prima versione della voce 134:
**Altro** ospita raccolte separate dai corsi con cinque modalità, istruzioni
ereditate o sostitutive, importazione locale e schede versionate.
`shared/collections.ts` definisce i contratti; `electron/main/collections/`
possiede repository, lavori riprendibili, profili e adapter FFmpeg/Gemini.
I dati restano in `library/collections/` e non entrano in lezioni, statistiche,
RAG o pubblicazione dei corsi. `CollectionNavigation` e `CollectionsWorkspace`
forniscono archiviate, ricerca, impostazioni, fonti e lettura senza tracker.
Main/preload validano i comandi; updater e chiusura rispettano i lavori attivi.
Il [piano e stato dei collaudi](docs/product/raccolte-altro-piano-2026-11-16.md)
documenta verifiche tecniche e prova qualitativa personale ancora aperta.
`npm run test:collections`, dopo la build, verifica il percorso completo,
due processi Electron e l'app compilata in profili temporanei senza chiavi AI.
`tools/audit_test_inventory.cjs`, incluso nel gate e in CI, controlla marcatori
di esclusione, rimozioni e registrazione degli scenari. Il gate comprende
anche RAG offline, contratto Release e prove delle raccolte dopo la build.
La [verifica dei casi limite](docs/quality/raccolte-casi-limite-2026-11-16.md)
documenta le correzioni e la prova locale sul primo audio reale.
La prova Gemini autorizzata è completata con 18 sezioni e 55 citazioni verificate.
Il validatore gestisce citazioni letterali tra estratti contigui; gli errori
di contratto espongono solo motivi fissi e la ripresa esplicita usa feedback.
L'interfaccia separa modello della prossima scheda e provenienza storica.
Gate aggiornato: 914 unit, 24 Python, 41 Node e controlli Electron/build/PDF;
resta la valutazione qualitativa finale dell'utente, con limiti nel rapporto.
Nessuna nuova dipendenza o migrazione dei corsi. La prima implementazione e'
stata distribuita nella 0.2.2 e viene estesa dalle richieste della 0.2.3.

La versione 0.2.1 uniforma la lista delle lezioni per data decrescente in
Tutti i corsi, singoli corsi e filtri di studio (D-0531). `useLectures`
ordina solo il risultato filtrato, con fallback alla data di importazione,
senza modificare l'ordine usato dai consumatori backend. La regressione
`lectureOrdering.browser.tsx` verifica corsi attivi, archiviati e senza corso,
stati, ricerca e cambio di stato nel renderer Electron. Nessuna migrazione.
Note in `docs/releases/0.2.1.md`. Gate completo passato: 880 unit, 24 Python,
41 Node, updater, Electron con riavvio, build e PDF reali. Setup verificato
con 378 file build, nove componenti NSIS e tre backup; runtime RAG isolato
e gate ricerca locale superati (D-0532). Installer non firmato e non eseguito;
restano i limiti sulle installazioni reali descritti nelle note.
Release pubblica [v0.2.1](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.2.1)
con installer, blockmap e manifesto verificati; feed pubblico confrontato
con il file locale e tag sul commit `ec8e3f4` (D-0533).

Il 16 novembre la versione sorgente passa a 0.2.0 e integra `electron-updater`
6.8.9 per Windows NSIS: controllo in background, note, consenso al download
e riavvio esplicito con barriera sui salvataggi e sui lavori attivi (D-0528).
`shared/appUpdate.ts`, `electron/main/appUpdater.ts` e `AppUpdates.tsx` separano
contratto, servizio main e interfaccia; `updateShutdownGate` blocca nuovi IPC
durante il riavvio. Note versionate in `docs/releases/`; il workflow manuale
`release.yml` prepara una bozza dopo il gate. Setup generale 0.2.0 rigenerato
e verificato: 378 file build, nove componenti NSIS incluso `app-update.yml`,
manifesto/note e tre backup coerenti; runtime RAG isolato, modello pubblico e
rifiuto modello corrotto passati. Verifiche: 880 unit, 24 Python, 41 Node,
updater reale su loopback, Electron con riavvio, ricerca locale e PDF reali.
Il menu dei corsi evita lo scroll provocato dal focus (D-0529). Installer
non eseguito, non firmato; nessuna Release binaria pubblicata. Prima della
distribuzione restano collaudo tra due installazioni reali e firma/UAC.
[Procedura e limiti](docs/publishing/aggiornamenti-windows.md);
[ricerca iniziale](docs/research/aggiornamenti-automatici-github-2026-11-15.md).

Setup generale rigenerato il 15 novembre con Gemini 4 Hydrogen selezionabile
anche per Q&A: verificati 378 file build, otto componenti NSIS, manifesto e
tre backup. Gate completo: 871 unit, 24 Python, 41 Node, Electron con riavvio
e PDF reali. Il setup richiede installazione manuale con Lezionify chiuso.

Gemini 4 Hydrogen è selezionabile nelle impostazioni; quando scelto viene
tentato per primo anche nel Q&A e nella Sala, con fallback esistente (D-0524).
La prova comparativa su tre lezioni di corsi diversi è completata; dati e
risultati personali restano in `local-artifacts/hydrogen-3-corsi/` ignorato.

Il 13 novembre le voci 146–151 aggiornano le statistiche a settimane locali
lunedì–domenica, separano riepilogo e medie in grafici dedicati e aggiungono
la ripartizione mattino/pomeriggio con soglia locale configurabile. In presenza
di rettifiche non collocabili la ripartizione viene sospesa. Memo dispone di
una pagina nella barra laterale e conserva il pannello rapido; l’evidenziatore
gestisce anche il rilascio fuori dal lettore. Nessuna nuova dipendenza.

Setup generale rigenerato il 13 novembre con statistiche e salvataggio Mermaid:
379 file build confrontati, otto componenti NSIS, manifesto e backup verificati.
Gate completo: 868 unit, 24 Python, 41 Node, Electron con riavvio e PDF reali.
Runtime RAG locale isolato e rifiuto modello corrotto verificati; i limiti
sulla consegna iCloud e sulle duplicazioni storiche restano in D-0512/D-0513.


Il 13 novembre: `StudyHistoryOverview` usa lo storico giornaliero dei crediti
dei corsi attivi restituito da `getStudyAnalytics`, con intervalli mobili di
sette giorni e medie esplicitate. `MermaidExportContext` rende disponibile
il pulsante manuale nella lettura; condivide l'identità con l'anticipazione.
Il registro verifica la presenza del file e la normalizzazione Mermaid tratta
identificatori di sottografi con spazi. Dettagli e limiti in D-0509/D-0510.


Il 12 novembre viene implementata l'anticipazione Mermaid verso Foto iCloud:
`useIpadAnticipation` riusa i tick di studio Focus, `ipadAnticipation` identifica
il blocco e gli schemi successivi, `MermaidDiagram.mermaidPng` genera copie chiare.
`electron/main/ipadExport.ts` possiede destinazione, coda e registro locale
`ipad-diagrams.json` nel profilo, con contratti `shared/ipadExport.ts` e IPC
riservato al renderer principale. Impostazioni in `IpadExportSettings`;
nessuna dipendenza nuova. Prove e limiti nel
[piano di condivisione](docs/product/condivisione-mermaid-ipad-2026-11-12.md).
Soglia sul blocco ridotta a 10 secondi in D-0506. Setup generale rigenerato e
verificato D-0507: 378 file build confrontati, otto componenti NSIS, manifesto,
backup e runtime locali controllati. Gate completo con 864 unit passato.

Setup generale aggiornato D-0502: scatola esami, pulsanti/Musica, quattro profili
audio e percorso ENG D-0500 inclusi. Verificati 378 file, payload NSIS e runtime
locali; gate 859 unit, Electron completo con riavvio e PDF reali passato.
Dettagli in `docs/product/esami-pulsanti-suoni-2026-11-11.md`.

La richiesta dell'11 novembre aggiunge `CourseSource.collection` per i PDF
della scatola esami, conservati sotto `course-rag/exams/<hash-corso>/` con
copie deduplicate; API IPC separate per aggiunta e rimozione dalle fonti.
`ambientLeveling.ts` tratta soltanto i quattro nuovi profili del catalogo,
che comprende anche la categoria ambienti. Pulsanti e ingressi Musica riusano
i componenti esistenti. Perimetro, misure e stato del collaudo in
`docs/product/esami-pulsanti-suoni-2026-11-11.md`.

L'intervento dell'8 novembre sposta la stima Focus in `StudyEstimateDetails`.
`studyActivity` unifica esclusioni e tick di studio; `paragraphObservation`
attribuisce il Q&A ai blocchi e mantiene la posizione indipendente dallo zoom.
`studyForecast` conserva localmente previsioni/esiti prospettici, con intervalli
empirici per fase, lingua e metodo e verifica della copertura successiva.
Voci 126/127 concluse; 131 implementata, calibrazione personale ancora aperta.
Metodo, dati, verifiche e limiti in `docs/product/stima-tempi-2026-11-08.md`.
Setup generale aggiornato e verificato D-0483: 377 file build e payload NSIS
confrontati, 819 unit e regressioni Electron con riavvio passate.

`shared/repetitionStudy.ts` ripartisce i crediti audio per giorno locale;
le riprese ritentano i crediti non salvati prima di trascrivere. La stima
include anche i riquadri Nota renderizzati. Dettagli in D-0475–D-0477.

L'intervento del 4 novembre aggiunge crediti idempotenti RIPETERE e richiesta
IPC per la lettura stimata, sospensione del tracker durante RIPETERE, campioni
con grassetto/posizione/Nota e una correzione limitata delle conclusioni globali
RAG. Stato parziale, prove e vincoli in
`docs/quality/completamento-autonomo-2026-11-04.md`; piano in
`docs/product/piano-completamento-autonomo-2026-11-04.md`.


Le traduzioni inglesi conservano localmente l'ultima risposta e una
ricostruzione di tentativo non validata, separata dalla dispensa inglese valida;
la risposta successiva le sostituisce. Dettagli e limiti in
`docs/product/traduzione-dispense.md`.
Gli errori della singola traduzione ENG non fermano le lezioni successive;
annullamento e problemi di persistenza locale continuano a fermare la coda.
Il setup Windows rigenerato D-0461 include la modifica: 802 test unit,
typecheck, lint e controlli del pacchetto superati. Nell'archivio personale
una dispensa ENG è stata recuperata da un tentativo; una resta da tradurre.

D-0453 rigenera il setup Windows 0.1.0 con D-0449–D-0451: 377 file build
confrontati, nuove funzioni, corpus/licenze e payload NSIS verificati. Runtime
RAG isolato positivo, incluse inferenza senza rete, worker PDF e gestione
modelli. Residue rinviate e modelli precedenti conservati su richiesta utente;
nessuna API AI aggiuntiva. Installare il nuovo setup con Lezionify chiuso.


D-0450 aggiunge la chat di verifica degli esercizi in RIPETERE, con storico
locale `esercizi.json`, contratti/IPC e validazione separati. `useModalFocus`
coordina lo stack attivo, Memo vi aderisce e `RecorderOverlays` differisce il
popup USB durante RIPETERE. `focusRagPreparation.ts` conta i tick accreditati
per corso; la Sala usa warmup dei soli pesi locali. Le traduzioni grandi
mantengono il validatore completo senza imporre schemi dinamici complessi al
provider, causa riprodotta del rifiuto 400 sintetico. Tempi USB senza percorsi
nei log e nuovi tool di diagnosi/benchmark in `tools/`. Nessuna dipendenza.
Resoconto, 18 invii reali sintetici e limiti personali/provider in
`docs/product/interventi-selezionati-2026-10-29.md`.


D-0437–D-0444 implementano i dodici interventi di studio richiesti il 28 ottobre.
`sectionRevision` separa anteprima, conferma e ripristino con controllo delle
fonti; `paragraphEstimate`, `paragraphObservation` e `studyInactivity` raccolgono
conteggi locali e gestiscono stime/soglie esplicitamente confermate. Il corpus
monolingue compresso e le licenze sono in `public/dictionaries`, con conversione
riproducibile in `tools/build_italian_dictionary.py`. Pipeline conserva import
pendenti; Q&A ha ricerca web per domanda, rendering condiviso e nuovi default;
annotazioni compatibili con sottolineature. Uso e limiti in
`docs/product/studio-dodici-interventi-2026-10-28.md`. Nessuna dipendenza aggiunta.
Gate D-0445: 783 test unit in 59 file, typecheck, lint, 24 Python, 41 Node,
regressioni Electron generali con riavvio, build e PDF reali riusciti.
D-0446 rigenera il setup generale con questi interventi: 378 file confrontati,
corpus e licenze verificati, NSIS e runtime RAG isolato superati. Per usare
l’aggiornamento serve installare il nuovo setup con Lezionify chiuso.

La modalità RIPETERE affianca STUDIO nell'ingresso Audio: prende automaticamente
l'ultimo audio USB, lo trascrive e confronta il ragionamento a voce alta con un
file di appunti scelto dall'utente. `electron/main/repetition.ts` conserva fonti,
risultati e checkpoint separati in `library/RIPETERE`; `shared/repetition.ts`
definisce il contratto IPC e `ai/repetitionPrompt.ts` le regole del confronto.
`RecorderEntry` presenta la scelta; `RepetitionWindow` permette avvio, sospensione,
ripresa e consultazione locale dallo storico laterale. Nessuna nuova dipendenza.
Uso, limiti e collaudi in `docs/product/ripetere-2026-10-28.md`.
Setup Windows 0.1.0 rigenerato: 374 file build confrontati con il pacchetto e
runtime RAG verificato in profilo isolato senza inferenza in rete.

L'indagine del 27 ottobre conserva le dodici segnalazioni nella lista futura
(voci 106–116 e richiamo alla 71). D-0433 corregge la stima: il campionamento
accredita tutta la porzione visibile, con peso proporzionale ai bordi, e il
Focus espone lo stato di raccolta dati. Il Q&A Focus aggiunge Allega slide
come ingresso esplicito alla selezione PDF, collaudato nel LectureDrawer fino
al salvataggio e all'anteprima senza invio AI. Causa storica del caso personale
allegati non riprodotta; il nuovo percorso è verificato.
`tests/unit/october27Diagnosis.test.ts` riproduce il rifiuto degli stili nei
diagrammi di stato e la prosa interpretata come matematica dopo dollari
sbilanciati, con due fallimenti attesi finché le voci restano aperte.
Evidenze e limiti in `docs/quality/indagine-segnalazioni-2026-10-27.md`.

Il gestore Gemini estende la generazione dell'archivio all'intero pool finito
di chiavi e modelli, senza deadline complessiva implicita. Restano timeout
per tentativo, quote e annullamento; Q&A conserva i budget interattivi.
Diagnosi, regressioni e revisione locale delle dispense in
`docs/quality/gemini-pool-revisione-dispense-2026-10-26.md`.

La Sala di consultazione (D-0413) introduce l'ingresso RAG essenziale scelto
dall'utente: corsi, domanda ed esempi locali, con cronologia e materiali aperti
su richiesta. I risultati conservano il layout precedente. Uso e verifiche in
`docs/product/sala-consultazione-2026-10-25.md` e confronto in `design-qa.md`.

Lezionify è un'applicazione desktop Electron con React e TypeScript in fase alpha:

- **Backend:** `ArchiveService`, validazioni runtime, scritture atomiche serializzate, recovery, cache in memoria, ricerca MiniSearch, credenziali protette tramite `safeStorage`, gestione e verifica suoni di sottofondo offline e pipeline archivio persistente e riprendibile.
- **Frontend:** renderer React modulare con caricamento differito per Dashboard, drawer, Q&A, Markdown/KaTeX, Mermaid, suoni di sottofondo offline Web Audio e strumenti di studio; sidebar con corsi attivi e archiviati, menu contestuale e liste di studio limitate ai corsi attivi.
- **Qualità:** 743 test Vitest in 56 file dopo la correzione Gemini del 26 ottobre; restano disponibili 24 regressioni Python (14 ASR e 10 ricerca Q&A), 41 test Node Q&A, scenari React in Electron, typecheck, lint e build locali. CI Windows disponibile; snapshot dei sorgenti del 25 ottobre con gli interventi del 20–23 ottobre, verificato prima della pubblicazione in `docs/quality/pubblicazione-github-2026-10-25.md`.

Gli interventi D-0404 sullo studio introducono la soglia di cinque minuti per
l'attrito di uscita Focus, Ctrl+T con selezione e lingua della dispensa,
fallback Bergamot per parole assenti e gestione dei successi Spotify privi di
JSON. Il traduttore è incluso nel modulo iniziale del renderer per aprirlo
prima di configurare e tradurre. La coppia collusion/collusione è aggiunta dai
supplementi riproducibili di `tools/build_dictionary.py`. Uso e verifiche in
`docs/product/focus-traduttore-spotify-2026-10-23.md`.

D-0406 estende il RAG alle domande realistiche di studio: recupero distribuito
tra lezioni nelle ricerche trasversali, precedenza dei vincoli correnti sullo
storico, fino a due passaggi originali sulle modalità d'esame, regole per
esercizi generati e avvisi sulle assenze globali attribuite al docente.
Benchmark aggiuntivo di otto casi sintetici e ispezione locale di 32 domande
sui quattro corsi; risultati e limiti in
`docs/product/rag-domande-studio-2026-10-23.md`.
- **Ricerca:** benchmark riproducibili per confrontare pipeline ASR locali, Colab e Gemini senza versionare audio o trascrizioni reali.

`docs/research/costi-dispense-gemini-openai-2026-11-14.md` conserva la ricerca
sui costi API per le dispense inglesi: listini datati, misure aggregate,
chiamate del flusso e preventivi distinti per traduzione, italiano + inglese
e trascrizione audio. Fonti, formule e limiti consentono di aggiornare la
stima senza interpretarla come consuntivo o scelta di provider (D-0523).

Il controllo ENG in `electron/main/ai/translationIntegrity.ts` recupera i
diagrammi Mermaid originali quando la traduzione ne altera la struttura
(D-0366), conservando i controlli sul resto della sezione, e distingue
componente strutturale e indice di sezione negli errori, senza testo privato.
`translationDocument.ts` traduce sezioni intere con segnaposto verificati per
formule/codice, schema stringa per sezione, gruppi seriali con contesto completo
e una passata correttiva limitata alle sezioni non valide. La pipeline mostra
l'avanzamento e conserva risposte aggregate e tentativi correttivi separati.
`translationPlan.ts` resta disponibile per i tentativi storici e per riconoscere
documenti privi di prosa. `tools/diagnose_eng_replay.cjs` controlla i tentativi
precedenti e la ricostruzione locale senza rete. Prove reali, limite dei 503,
formato dei tentativi e stato ancora aperto della voce 122 in
`docs/quality/pipeline-eng-2026-11-11.md`; incluso nel setup verificato D-0502.
Il percorso precedente è documentato in
`docs/quality/integrita-eng-indagine-2026-10-19.md` (D-0355).
La successiva ricorrenza D-0357 gestisce soltanto copie display aggiuntive,
identiche a formule già conservate nella stessa sezione e su righe autonome;
registra conteggi senza contenuti e mantiene il controllo finale. Replay reale
positivo e 609 test; un nuovo invio di verifica è stato bloccato dalla quota.

La ripresa D-0364 conferma sul replay reale la correzione delle etichette
Mermaid D-0361 e limita i fallback automatici ENG ai modelli completi.
`ArchiveService.getManagedKeys()` distingue gruppi configurati da appartenenze
legacy non verificate: queste conservano RPM e cooldown condivisi, ma una
quota giornaliera sospende soltanto la chiave effettivamente provata. I gruppi
noti conservano la sospensione per progetto. Il budget assoluto di sei invii
di D-0364 è stato successivamente esteso al pool finito per l'archivio;
resta valido per le richieste interattive ordinarie.

Le voci Memo, log giornalieri e nuova esportazione sono implementate in
D-0367–D-0369: `MemoActivityPreview` e `memo.css` affiancano le catture esistenti;
`shared/appLogs.ts` espone la lettura di un giorno tramite indice di intervalli
in `AppLogger`; `PdfExportDialog` condivide selezione e lingua tra archivio,
drawer e Focus, con `lectureIds` validati nel main. `AmbientLoopPlayer` gestisce
le dissolvenze dei soli suoni offline (default 1 secondo, D-0370), con invalidazione
dei caricamenti superati nel provider. Transizioni Spotify/YouTube ancora aperte.
Uso, limiti e verifiche in `docs/product/memo-log-pdf-transizioni-2026-10-19.md`.

Le otto richieste del 20 ottobre sono implementate in D-0379.
`shared/qnaContext.ts` seleziona estratti pertinenti di altri Q&A soltanto su
opt-in validato nel main; lo storico corrente e il contesto completo restano
indipendenti. `useNumericPreference` conserva larghezza e zoom Q&A;
`useQna` registra l'ultima discussione per lezione. `MemoTodoText` gestisce
modifica esplicita e annullamento. `battery.ts` nel main legge lo stato Windows
con comando locale fisso; `BatteryIndicator` mostra la piccola emoji anche
in fullscreen. Catalogo esteso a 16 suoni e stato download per file con hash,
errori e conservazione degli integri. Il caso Mermaid con stili terminati da
punto e virgola è coperto anche dal PDF reale. [Uso, fonti e verifiche](docs/product/interventi-2026-10-20.md).

## Mappa del repository

Il completamento D-0400–D-0403 aggiunge lavori locali riprendibili dell'indice,
cache misurabile e pulizia sicura, numerazione RAG stabile/ufficiale e controllo
AI fallibile delle affermazioni. `shared/courseGrounding.ts` valida i collegamenti;
`shared/courseAnswerSections.ts` condivide la distinzione delle sezioni fra
main e renderer; `courseRagGrounding.ts` prepara il controllo e gli avvisi locali.
`courseRagPackageCheck.ts` offre un controllo CLI isolato del vero pacchetto,
incluso download pubblico esplicito. Worker RAG e librerie native sono estratti
in ASAR; `pdf-layout.cjs` tratta prudentemente colonne e tabelle. Fonte, test,
benchmark e limiti in `docs/product/rag-completamento-2026-10-23.md`.

L'evoluzione RAG D-0397 separa piano della domanda (`courseRagQuery.ts`),
finestra di evidenza sostituibile (`courseRagContext.ts`) e ricerca semantica
locale (`courseRagSemantic.ts`). Il worker statico `embedding-worker.cjs`
esegue MiniLM multilingue q8 su CPU con Transformers.js 4.3.1; il modello è
opzionale, scaricato esplicitamente e fissato a una revisione immutabile.
I corpus esterni sono immutabili e separati dalle conversazioni, con migrazione
compatibile; MiniSearch viene riusato e aggiornato per fonte. I vettori restano
nel profilo locale. Piano, benchmark, prove personali e limiti sono descritti in
`docs/product/rag-implementazione-2026-10-22.md`.

Gli interventi del 22 ottobre (D-0391/D-0392) aggiungono `CopyGuard.tsx` e
`src/utils/copyGuard.ts` per la copia Memo protetta 08:00–17:30 configurabile,
`useModalFocus.ts` per isolamento/focus dei dialoghi e
`courseAnswerSections.ts` per distinguere le sezioni esplicite del RAG.
`electron/main/ai/courseRagCompletion.ts` concentra schema, validazione e
fallback del completamento RAG, condivisi con il collaudo reale opzionale.
Il recupero successivo condivide un budget di 12 invii e 10 minuti fra tutti
gli approfondimenti, con più giri e backoff annullabile;
[diagnosi e verifiche](docs/quality/rag-recupero-2026-10-22.md).
Q&A supporta Breve/Media/Lunga; chat, Memo, Focus Lock e player dei suoni sono
stati affinati senza aggiungere elementi al Focus oltre all'icona Musica esistente.

`CourseDefinition.publishToGithub` conserva la scelta per corso;
`AppSettings.legacyPublishingCourseCodes` registra la migrazione iniziale senza
ricifrare credenziali. Il publisher filtra conteggi e invii, ricontrolla il
consenso e verifica che vecchi commit locali non includano corsi ora esclusi.
Nuovi scenari in `tests/integration/october22Scenarios.browser.tsx`, collaudo
RAG opzionale con budget persistente in `tools/run_course_rag_real.cjs` e verifica
del setup in `tools/verify_installer.cjs`. [Uso, verifiche e limiti](docs/product/interventi-2026-10-22.md).

`LectureRecordingTimes` e `src/utils/lectureRecordingTimes.ts` mostrano gli orari
audio in sola lettura nel drawer, distinguendo fine calcolata e dati assenti.
Sidebar ancorata alla viewport con Musica sopra la ricerca e Memo con barra
azioni e menu di gestione gruppi riusano player e persistenza esistenti.
`tests/integration/interfacePolishScenarios.browser.tsx` contiene i relativi
collaudi sintetici. [Uso, diagnosi e limiti](docs/product/orari-musica-memo-2026-10-21.md).

Le modifiche del 21 ottobre aggiungono `shared/studyCorrections.ts` per rettifiche
locali non distruttive, `StudyTimeRemovalDialog` nella Dashboard e il controllo
condiviso `electron/main/ai/connectivity.ts`, configurato con `net.isOnline()`
nel main. Memo sospende tracker/stima e mostra Tutti come lista compatta;
`soundShuffle.ts` gestisce Casuale nel provider audio. Toggle Q&A, stili per CSS
differito e traduttore a due riquadri riusano i percorsi esistenti.
[Uso, prove e limiti](docs/product/interventi-2026-10-21.md).

```text
Lezionify/
|-- .github/
|   |-- workflows/ci.yml       # quality gate Windows
|   `-- ISSUE_TEMPLATE/        # moduli per bug e feature
|-- docs/
|   |-- assets/                # logo, screenshot sintetici e tour visuale del README
|   |-- product/               # proposte di prodotto future
|   |-- publishing/            # roadmap distribuzione, checklist GitHub e bozza LinkedIn
|   |-- quality/               # checklist e report di collaudo
|   `-- research/              # ricerca ASR, Q&A, traduzione offline e musica durante lo studio
|-- electron/
|   |-- main/                  # servizi backend e processo principale
|   |   |-- publishing/        # pubblicazione testo su GitHub, Git, README e checkpoint per destinazione
|   |   `-- ai/                # richieste Gemini, abort streaming, scheduler, quote, checkpoint, pipeline persistente e categorie di fallimento
|   `-- preload/               # bridge IPC esposto al renderer
|-- resources/                 # icone per il packaging desktop
|-- public/dictionaries/       # dati EN/IT FreeDict/WikDict con attribuzione e licenza, inclusi nel renderer
|-- shared/                    # contratti IPC, tipi e helper condivisi
|-- src/
|   |-- components/            # componenti React
|   |-- hooks/                 # stato e orchestrazione del renderer
|   `-- utils/                 # helper del frontend
|-- tests/
|   |-- unit/                  # suite Vitest deterministica
|   |-- python/                # regressioni offline del benchmark Gemini
|   `-- integration/           # scenari Electron e test remoti opzionali
|-- tools/                     # manutenzione, collaudi e benchmark
|-- AGENTS.md                  # regole operative permanenti
|-- DECISIONI.md               # registro append-only delle decisioni
|-- IDEA_INIZIALE.md           # visione storica del prodotto
|-- README.md                  # presentazione pubblica in inglese
|-- README.it.md               # presentazione pubblica equivalente in italiano
`-- STRUTTURA_PROGETTO.md      # questo documento
```

`local-artifacts/`, `.library-data/`, `benchmark_outputs/`, `out/` e `dist/` sono locali e ignorate da Git.

I due README offrono accessi diretti ad appunti, avvio locale e scelte tecniche
con collegamenti a moduli e collaudi. `docs/assets/demo/` conserva un tour GIF
di 48 secondi e la descrizione testuale bilingue; `tools/build_readme_tour.mjs`
lo ricostruisce dai tre screenshot sintetici già revisionati usando FFmpeg
esistente, senza nuove dipendenze, profili personali o richieste AI.

La chat di corso usa `shared/courseRag.ts`, `electron/main/courseRag.ts` e
`courseRagIndex.ts` per fonti, passaggi, conteggi, persistenza e richieste
strutturate Gemini. Collegamenti e testo estratto restano in
`userData/course-rag`, separati dall'archivio delle lezioni. PDF.js lavora nel
worker statico `resources/course-rag/pdf-worker.cjs`, emesso dalla build in
`out/main/course-rag`. `src/components/CourseChat.tsx` integra conversazioni,
fonti, citazioni e selezione esplicita di pagine nel lettore PDF esistente.
Uso, scelte e limiti in `docs/product/rag-corso-2026-10-17.md` (D-0343/D-0344).

Le catture rapide conservano gruppi opzionali e selezione in `scratchpad.json`,
con contratti condivisi, validazione runtime e salvataggio atomico. UI in
`QuickCaptureOverlay`, orchestrazione in `useQuickCapture` e copia raggruppata
in `src/utils/quickCapture.ts`. I dati precedenti restano in Senza tag.
`src/utils/studyEstimate.ts` contiene il calcolo puro dello studio residuo;
`useStudyEstimate` campiona il documento Focus e conserva solo coordinate,
tempi e impronte in `localStorage` per lezione. Preferenza nelle Impostazioni.
Scelte, uso e verifiche in
`docs/product/catture-gruppi-stima-studio-2026-10-17.md` (D-0341/D-0342).

`docs/product/attivita-future.md` raccoglie le attività richieste e il loro stato di
implementazione, con caselle di avanzamento e criteri adottati.

`docs/product/punto-ripresa-2026-10-16.md` conserva risultati, verifiche e rinvii
della sessione, con la voce 18 sui suoni offline completata in D-0340. La ricerca
`docs/research/suoni-sottofondo-apple-valutazione-2026-10-16.md` documenta fonti
Apple ed equivalenti open source. `docs/research/suoni-equivalenti-catalogo-2026-10-16.md`
raccoglie i sei suoni adottati con provenienza, licenze e verifiche locali;
i suoni scaricati risiedono in `userData/ambient-sounds` su richiesta esplicita.

`docs/product/guida-skill-codex.md` descrive l'uso delle otto skill Matt Pocock
installate nel profilo personale Codex, esterne al repository e al pacchetto
dell'app: criteri di scelta, prompt, limiti e coordinamento con le regole locali.
La guida include anche `grilling`, aggiunta successivamente per l'intervista;
`docs/product/priorita-1-5-2026-10-15.md` raccoglie scelte e verifiche risultanti.

`docs/product/idee-future-2026-10-13.md` conserva la coda delle attività ancora
aperte e quelle sospese, con descrizioni e identificativi originali.
`docs/product/idee-future-backup-2026-11-13.md` è il backup integrale precedente
alla pulizia: conserva le attività concluse, i vecchi ordini e tutti gli
aggiornamenti storici. La coda operativa resta soltanto nel primo file.

`docs/product/resoconto-interventi-2026-10-15.md` è il punto di ripresa della
revisione iterativa autorizzata su tutte le voci aperte: esiti, scelte e collaudi.
`docs/product/implementazione-scelte-2026-10-15.md` registra le risposte approvate,
l’implementazione e i collaudi; `funzioni-approvate-2026-10-15.md` nella stessa
cartella descrive uso e limiti. Slide PNG locali in `qna-images`, anteprime e
pulizia nelle impostazioni; ENG anche negli import con elaborazione automatica.

`resources/translation/` conserva manifest, adattatore e licenze per Bergamot;
la build emette `out/main/translation-runtime`, fuori ASAR nel pacchetto Windows.
Modelli opzionali in `userData/offline-translation`, testi elaborati senza rete.
`shared/musicCatalog.json` conserva sei video e 54 inizi di traccia originali;
correzioni timestamp nel profilo renderer. `electron/main/spotify.ts` gestisce
PKCE loopback e credenziali cifrate in `userData/spotify.json`; pilota reale
account/dispositivi ancora da completare dall’utente.
`prototypes/balance-pause/` è un nucleo sperimentale con test, fuori dalla build
di produzione: non equivale a una mini app installabile o a un trasporto BLE.

`docs/research/traduzione-frasi-offline-2026-10-13.md` conserva il recupero del
vocabolario e tre piloti CPU per frasi EN ↔ IT: OPUS/ONNX, modelli Argos con
CTranslate2 e Mozilla/Bergamot WASM. I runner `tools/offline_translation_pilot.mjs`,
`offline_translation_argos_pilot.py`, `offline_translation_bergamot_pilot.mjs` e
`offline_translation_analyze.mjs` usano 24 casi sintetici in
`tests/fixtures/offline-translation/cases.json`. Modelli, ambienti sperimentali,
hash e risultati restano in `local-artifacts/offline-translation/`, ignorato da
Git. Questi piloti precedono l’integrazione Bergamot D-0307/D-0308 descritta sopra.

`docs/research/traduzione-api-valutazione-2026-10-13.md` confronta le API online
con i piloti locali e verifica quote e condizioni. `tools/translation_api_mymemory_pilot.mjs`
esegue una sola passata online dei 24 casi sintetici con budget e checkpoint;
report e pagine ufficiali in `local-artifacts/translation-api-research/`, ignorato
da Git. Azure F0 è candidato per una futura prova, senza integrazione o account creati.

`docs/research/lara-translated-valutazione-2026-10-16.md` verifica Lara 3 di
Translated: servizio web/API, quota gratuita distinta dal pilota commerciale,
assenza di pesi pubblici individuati, privacy e denominazioni SDK, claim di
latenza confrontati con misure storiche Bergamot. Ricerca conclusa senza
benchmark Lara, nuovo provider o modifica alla traduzione offline.

`docs/research/musica-integrazione-valutazione-2026-10-13.md` confronta Spotify,
YouTube e file locali, verifica i timestamp delle compilation fornite e propone
un pilota personale del telecomando Spotify. La successiva integrazione D-0309 è descritta sopra; account reale non collegato.
`docs/research/musica-concentrazione-evidenze-2026-10-13.md` sintetizza sette studi
su lettura, memoria, ragionamento e attenzione, distinguendo evidenze e proposte.

`docs/research/timer-pausa-amazfit-balance-valutazione-2026-10-14.md` conserva
requisiti e configurazioni tecniche, valutazione delle API Zepp/BLE, protocollo,
piste REA e piano di ripresa del timer pausa offline sul Balance originale.
`timer-pausa-amazfit-balance-deep-research-2026-10-14.md` nella stessa cartella
è la copia integrale invariata del report fornito dall’utente. Il nucleo sperimentale
successivo è in `prototypes/balance-pause/`; nessuna installazione o prova hardware.

`docs/research/qna-alternative-gratuite-non-gemini-2026-10-13.md` conserva
integralmente la ricerca fornita dall'utente per modelli Q&A gratuiti diversi
da Gemini. `docs/research/qna-alternative-gratuite-valutazione-2026-10-13.md`
raccoglie vincoli, verifiche ufficiali, candidati Groq/Cloudflare e benchmark
ancora da eseguire. Nessuna integrazione o scelta definitiva del modello.
`docs/research/qna-benchmark-piano-2026-10-13.md` dettaglia prove progressive,
quote degli account, pilota, qualità, contesto lungo e criteri di selezione.
`tools/qna_benchmark.mjs` e `qna_benchmark_core.mjs` eseguono prove sintetiche
Groq/Cloudflare separate dall'app, con checkpoint, ledger dei consumi e risultati
in `local-artifacts/qna-benchmark/`. Le credenziali sono nel `.env` locale
ignorato da Git. Fixture in `tests/fixtures/qna-benchmark/`, regressioni offline
con `npm run test:qna-benchmark`; registro delle prove in
`docs/research/qna-benchmark-esecuzione-2026-10-13.md`.
`tools/qna_prepare_private.py` estrae domande reali e contesto in sola lettura;
`tools/qna_replay_private.mjs` le confronta riusando lock e ledger. Corpus e
risposte sono privati negli artefatti locali. `qna_research_snapshot.py` appende
un giornale Python senza contenuti personali; `qna_analyze.mjs` analizza le fasi.
Risultati e limiti in `docs/research/qna-benchmark-risultati-2026-10-13.md`.
Il punto di ingresso per riprendere il lavoro è
`docs/research/qna-non-gemini-ripresa-completa-2026-10-13.md`: conserva obiettivo,
conclusioni, mappa degli artefatti, comandi, vincoli e piano delle prove residue.
`qna_nonstream_diagnostic.mjs` confronta una sola generazione sintetica completa
Cloudflare con gli stream osservati; non è una misura di reattività della UI.
`qna_benchmark_checkpoint.mjs` controlla recupero dei tentativi, riserve senza
risposta salvata e intervalli delle sessioni dopo una pausa.

## Responsabilità

| Area | Responsabilità |
| --- | --- |
| Importazione | Copia sicura degli audio, metadati, deduplicazione e associazione al corso; video riordinabili convertiti localmente in un unico MP3 con FFmpeg incluso |
| Archivio locale | Persistenza JSON recuperabile e separazione tra fonti e derivazioni AI |
| Pipeline AI | Coda locale riprendibile: tutte le trascrizioni, poi dispense ITA, poi traduzioni EN; Gemini gestisce centralmente attese, retry e fallback. Studio set e Q&A restano flussi espliciti separati. |
| Viewer | Rendering Markdown, GFM, LaTeX e Mermaid con fallback |
| Ricerca e progresso | Full-text search, filtri, stato di studio, timer e statistiche; corsi archiviati consultabili separatamente, esclusi dalle liste e ricerche generali |
| Configurazione | Provider, modelli, corsi, orari e protezione delle credenziali |
| Pubblicazione | Sincronizzazione automatica di trascrizioni grezze e dispense ITA/EN; cartelle con nome corso e data, titoli per più lezioni nello stesso giorno, README bilingui e migrazione dei precedenti percorsi con hash. Configurazione con PAT cifrato, confronto dei contenuti con il branch GitHub, controlli all'avvio e periodici, retry e aggiornamenti dopo modifiche/pipeline/traduzioni. Nessun pulsante Pubblica. |

## Dati che non devono essere versionati

- Audio originali e output generati dell'utente.
- Libreria locale, log e metadati personali.
- Chiavi API, file `.env` e credenziali decifrate.
- Trascrizioni o dispense reali, salvo fixture sintetiche o esplicitamente anonimizzate.
- Output grezzi di benchmark contenuti in `local-artifacts/` o `benchmark_outputs/`.

Quando cambia la struttura reale, aggiorna questo documento e registra la scelta tramite `tools/append_decision.py`.

## Verifiche disponibili

`tests/integration/languageShortcutScenarios.browser.tsx`, filtro
`--language-shortcut-only`, verifica Ctrl+L con input nativo Electron e
fullscreen HTML reale, testo/PDF e campi editabili. Profilo sintetico e finestra
di test temporanea; diagnosi personale ancora aperta in
`docs/quality/ctrl-l-diagnosi-2026-10-16.md`.

`electron/main/languageShortcutDiagnostics.ts` osserva soltanto Ctrl/Cmd+L
quando il processo parte con `LEZIONIFY_TRACE_CTRL_L=1`. Il preload espone
il flag booleano e il drawer registra arrivo/esito/stato della lingua nel log
locale senza testo o identificativi. Strumentazione temporanea da rimuovere
alla conclusione della diagnosi; prova nativa anche con l'intera `App` montata.

`useFinalLectureReturn` coordina in `App` il ritorno a Tutte le lezioni dopo
il salvataggio riuscito dell'ultima lezione da studiare del corso. Timer di
2 secondi annullabile, avviso nel drawer ordinario/Focus e sessione salvata
dal ciclo di vita esistente, senza Focus Lock automatico. Scenari e limiti in
`docs/quality/ultima-lezione-2026-10-16.md`.

`src/utils/markdownMath.ts` normalizza i delimitatori dei blocchi LaTeX multilinea
nella copia renderizzata da `MarkdownViewer`, condivisa fra lettura ordinaria,
Focus e PDF. Evita che il parser inglobi il resto della dispensa quando apertura
e chiusura aderiscono alla formula. Non riscrive file né contatta servizi AI;
regressioni in `tests/unit/markdownMath.test.ts`, filtro Electron
`--math-rendering-only` e fixture di export PDF IT/EN.

`src/utils/sectionAlignment.ts` collega localmente i capitoletti IT/EN per
numero, titolo univoco o struttura compatibile. `useReadingPosition` condivide
in memoria il punto corrente tra le viste e salva il nuovo segnalibro senza
testo. Regressioni in `tests/unit/sectionAlignment.test.ts` e nei collaudi
React Electron della lettura e del cambio lingua con pulsante/Ctrl+L in Focus.

- `npm test`: suite Vitest in `tests/unit/`, incluse regressioni della pipeline, errori strutturati, proprietà dei file audio durante la rotazione Gemini e fallback multimodale, archiviazione reversibile dei corsi, sincronizzazione GitHub bilingue e migrazione dei percorsi, scheduler offline, SDK streaming con fetch sintetico, importazione di video sintetici con FFmpeg reale e scelta del lunedì più vicino e persistenza reversibile del metadato Laboratorio; totale della singola lezione senza duplicazione della sessione corrente; conteggio delle parole delle dispense rispetto allo stesso corso, riassegnazione e archiviazione del corso, cache e diagnostica delle fasi senza contenuti privati; vocabolario offline con dati reali, flessioni, locuzioni, validazione e retry; log dettagliato Gemini e conservazione di 5000 eventi.
- `npm run test:benchmark`: 24 test Python offline: metriche, checkpoint, merge, lifecycle/fallback ASR, estrazione conservativa dei casi Q&A e journal senza testi privati.
- `npm run test:qna-benchmark`: 41 test Node offline per parser, timeout, abort, riserve di consumo, protezione delle credenziali, fixture, replay privato e ripresa conservativa dei tentativi/sessioni.
- `npm run test:hooks`: scenari React reali da `tests/integration/` in una finestra Electron nascosta, inclusi configurazione pubblicazione automatica, conservazione/pulizia PAT, filtri dei corsi archiviati, rollback/retry Q&A parziale, refresh della pipeline e importazione video con trascinamento, scorciatoia, retry e annullamento, home con titoli troncati, lingue allineate e menu Laboratorio; riquadri Markdown, tempi della lezione e conservazione della posizione PDF.
- `npm run test:qna-real`: collaudo Gemini opzionale con dati sintetici; report in `docs/quality/qna-live-check-2026-09-11.md`.
- `npm run audit:styles`: inventario dei selettori CSS; misura bundle in `docs/quality/renderer-bundle-report-2026-09-11.md`.
- `npm run check`: typecheck, lint, suite TypeScript/Python, scenari Electron e build di produzione.
- `.github/workflows/ci.yml`: esegue lo stesso quality gate su Windows senza credenziali esterne.

I collaudi manuali residui sono elencati in `docs/quality/quality-checklist.md`. La build non crea automaticamente una release firmata.

`electron/main/videoImporter.ts` gestisce selezioni native tramite ID opachi,
conversioni annullabili e staging in `video-import-temp/session-*` nell’archivio.
I temporanei propri interrotti vengono ripuliti all’avvio; l’MP3 finale usa
`audio/<id>.mp3` e gli stessi metadati di corso/data della pipeline esistente.
`electron/main/ffmpegPath.ts` centralizza il percorso assoluto dell’eseguibile
incluso, con risoluzione ASAR unpacked e senza ricerca nel PATH.
`src/components/VideoImportModal.tsx` è caricata su richiesta; i video originali
restano nella cartella dell’utente e i loro hash/ordine sono nei metadati locali.

La libreria locale contiene anche `publish-state.json` e `publish-repo/<hash-destinazione>/`;
il clone resta nella cartella dati dell'utente. I test di pubblicazione sono offline
e non eseguono Git né chiamate di rete. Piano e consuntivo:
`docs/product/publishing-implementation-plan.md`.

`electron/main/publishing/publicationLayout.ts` assegna percorsi leggibili e rifiuta
collisioni di nomi/titoli prima della scrittura. La migrazione rimuove soltanto file
generati nei percorsi posseduti dai checkpoint o dal precedente layout deterministico;
non elimina ricorsivamente cartelle o file estranei. Le traduzioni disponibili sono
pubblicate come `schema.en.md`, senza chiamate AI dal publisher. La proposta di una
repository unica per codice e lezioni è in `docs/product/repository-portfolio-plan.md`.

## Progetto Android separato (riferimento storico)

Le decisioni D-0186 e successive documentano anche un progetto autonomo di
diagnostica cellulare Android, precedentemente sviluppato in `APP_TELEFONIA/`.
La cartella non è presente in questo checkout e non fa parte dei sorgenti
pubblicati di Lezionify. Non è una funzione del runtime Electron né viene
verificata da `npm run check`.

## PDF locali nella modalita focus

`electron/main/focusPdf.ts` conserva cartella e associazioni per lezione in
`focus-pdfs.json` nel profilo Electron e concede URL temporanei solo per i PDF
selezionati tramite dialogo nativo. Legge le fonti senza scritture o cancellazioni.
`src/components/FocusWorkspace.tsx` gestisce divisore e spazio per Gemini;
`FocusPdfViewer.tsx` carica PDF.js su richiesta con canvas vicini al viewport.
Il lettore conserva pagina e coordinate relative durante zoom, variazioni del
divisore, resize e occultamento temporaneo. Le proporzioni delle singole pagine
caricate correggono la geometria senza spostare il punto di lettura.
La barra delle slide mostra prima pagina visibile/totale, aggiornata dalla stessa
geometria del punto di lettura. Il cambio PDF resetta il contatore; caricamenti,
errori e lezioni senza PDF non mostrano un totale precedente.
`usePaneZoom.ts` limita lo zoom al pannello interessato. Font, CMap, decoder e
worker vengono inclusi localmente dalla configurazione Vite. Nessun PDF viene
inviato all AI o incluso nelle pubblicazioni. Comportamento e limiti sono in
`docs/product/focus-pdf.md`; regressioni in `tests/unit/focusPdf.test.ts` e
`tests/integration/focusPdfScenarios.browser.tsx`.

## Classificazione automatica dei laboratori

`electron/main/laboratorySchedule.ts` applica le regole locali opzionali dei corsi:
appuntamenti con data e fascia oraria oppure giorni settimanali. I calendari
personali restano in `settings.json` nel profilo locale. Gli appuntamenti datati
hanno precedenza sugli slot ricorrenti nel matching, con soglia del 60 percento.
`electron/main/courseSchedule.ts` centralizza il calcolo della sovrapposizione.

Il flag `isLaboratory` resta sul record della lezione condiviso da audio,
trascrizione, dispensa ITA e traduzione EN. Si applica agli import USB, da cartella,
video e alle scansioni; le lezioni preesistenti vengono aggiornate all'avvio.
Le scelte esplicite true/false del menu destro prevalgono sulle regole automatiche.
La provenienza `laboratorySource: schedule` consente di ricalcolare soltanto i flag
automatici dopo variazioni di data, corso, calendario o durata. I vecchi flag senza
provenienza vengono conservati come scelte manuali. I ripieghi sulla data del file
e i campi di modifica usano giorno e ora locali.
La modifica o rinomina del corso conserva il calendario. I test in
`tests/unit/lectureLaboratory.test.ts` verificano anche conflitti, date, fasce,
periodo, conservazione delle derivazioni e fuso orario del ripiego mtime.

## Statistiche di studio dei corsi attivi

`getCourseStats` e `getStudyAnalytics` escludono i corsi archiviati dai conteggi,
totali e grafici; le sessioni restano salvate e tornano visibili al ripristino.
La media di studio per corso somma le sessioni per lezione completata con tempo
positivo, mostra il numero di lezioni del campione e distingue l'assenza di dati
con un valore nullo. I tempi generici non sono attribuiti alle singole lezioni.
Le sessioni collegate seguono il corso attuale della lezione.

`getLectureStudySeconds` legge il totale locale di una singola lezione su tutte
le date, escludendo la sessione indicata. `useStudyTracker` aggiunge i secondi
correnti per mostrarlo accanto alla sessione attuale nel Focus Lock, evitando
duplicazioni dei checkpoint e risposte obsolete. I tempi generici del corso
restano esclusi; in caso di lettura fallita il totale è Non disponibile.

`useLectures` ordina la vista generale per stato (In corso, Da studiare,
Completate) preservando l'ordine dentro ciascun gruppo. Il Dashboard mostra la
media e scarta risposte obsolete dopo un cambio dei corsi attivi. Regressioni in
`tests/unit/studyStatistics.test.ts` e nella suite React/Electron.

## Archivio, lunghezza delle dispense e discussione ridimensionabile

`src/utils/courseColor.ts` usa i colori configurati dei corsi e una palette
deterministica di ripiego per i riquadri delle icone in Tutte le lezioni.
Il metadato Laboratorio si presenta come etichetta in grassetto accanto al titolo,
senza evidenziare in azzurro la riga. La conferma di pulizia USB usa lo stesso
toast temporaneo dell’archivio completo: un secondo visibile e uno di dissolvenza.

`shared/lectureLength.ts` conta le parole del testo delle dispense italiane,
escludendo sintassi, codice, diagrammi e formule. `getLectureWordCounts` legge
le derivazioni locali dello stesso corso della lezione richiesta tramite IPC,
indipendentemente dai filtri e dall’archiviazione, e mantiene una cache in memoria
invalidata dai metadati dei file. Mancanza o errore di lettura sono distinti da
zero parole. Il drawer mostra conteggio e percentuale rispetto alla dispensa
più lunga dello stesso corso, indipendentemente dai filtri o dalla lingua
visualizzata. Senza corso assegnato mostra solo il conteggio e invita ad assegnarlo;
risposte obsolete dopo un cambio di lezione o corso vengono ignorate.

`PaneDivider.tsx` condivide trascinamento, frecce, Home e doppio clic tra PDF e
Discussione Contestuale. `ResizableQnaPane.tsx` gestisce la vista ordinaria;
`FocusWorkspace.tsx` riserva almeno 300 px alla discussione e 360 px alla
spiegazione, nascondendo temporaneamente le slide quando serve spazio.
Su finestre strette il layout consente lo scorrimento orizzontale.
`QnaSidebar.tsx` posiziona una nuova domanda una sola volta, conserva lo scroll
durante streaming e completamento e ripristina il punto di lettura dopo un resize.
La vista ordinaria limita l’altezza del pannello per mantenere separati gli scroll.

`electron/main/ai/progressDiagnostics.ts` traduce l’avanzamento delle dispense in
etichette di fase e contatori senza registrare titoli generati o contenuti privati.
Il log include segmentazione, singole sezioni, note d’esame, logistica del corso,
salvataggi, traduzioni e stati delle attività della pipeline. `LogViewerModal.tsx`
include queste sorgenti nel filtro AI Gemini e aggiorna i log ogni due secondi
solo mentre il pannello è aperto. La diagnostica non avvia nuove chiamate AI.
`geminiRequestManager.ts` registra anche coda, selezione e cambio modello,
rotazione/esclusione delle chiavi, quote, attese, retry, timeout e fine budget.
Ogni tentativo e risultato mostra numero, alias della chiave, modello e contesto
direttamente nel messaggio, con metadati strutturati nei dettagli tecnici.
Il pannello conserva gli ultimi 5000 eventi, anche dopo il riavvio, senza
registrare chiavi API, prompt o risposte. La rotazione del file resta a 5 MB.
Regressioni in `tests/unit/lectureLength.test.ts` e negli scenari Electron della
lista, del PDF e di `discussionDiagnosticsScenarios.browser.tsx`.

## Vocabolario offline

`public/dictionaries/` contiene i due dizionari FreeDict/WikDict 2025.11.23,
le attribuzioni e la licenza CC BY-SA 3.0, separata dal codice dell’app.
Vite copia questi dati in `out/renderer/dictionaries/` per il packaging.
`tools/build_dictionary.py` converte i sorgenti TEI locali e registra i loro hash.
`electron/main/localDictionary.ts` carica ogni dizionario al primo lookup,
riusando l’indice di `shared/dictionary.ts`. Il contratto IPC accetta solo testo
e direzione EN/IT, senza URL o percorsi; non usa rete e non registra le ricerche.

`useDictionaryShortcut.ts` gestisce Ctrl+T; `DictionaryOverlay.tsx` è caricata su
richiesta e usa un portal nell’elemento fullscreen o nel body. La casella offre
riconoscimento automatico IT/EN confrontando le voci nei due dizionari locali,
inversione manuale persistente nella casella, traduzioni, categorie, definizioni
della fonte, suggerimenti e retry. Ambiguità e assenze conservano la direzione.
Esc e autofocus delle modali sottostanti rispettano il vocabolario aperto.
Le flessioni inglesi comuni sono risolte solo verso lemmi presenti e compatibili
con la categoria grammaticale. Dal 15 ottobre alcune forme italiane comuni
di presente/imperativo rimandano a un unico lemma verbale attestato; più lemmi
non producono una scelta arbitraria. La lacuna «trascrivere» è colmata con una
sola voce inversa revisionata, riprodotta da `tools/build_dictionary.py` a partire
dalla coppia EN→IT locale e attribuita nei dati/NOTICE (29.661 voci IT→EN).
Le locuzioni richiedono una voce corrispondente;
non è un traduttore di frasi. Test in `dictionary.test.ts` e
`dictionaryScenarios.browser.tsx`; dettagli in `docs/product/vocabolario-offline.md`.

## Esportazione PDF e ripresa della lettura

I titoli personalizzati IT/EN sono in `Lecture.titleOverrides`, con regole in
`shared/lectureTitles.ts` e IPC dedicato in `ArchiveService`.
`LectureTitleEditor.tsx` si apre dalle righe di `LectureList` con doppio clic
o F2; cache UI e intestazioni di lettore, Focus e PDF sono aggiornate.
`PdfExportDocument` aggiunge una pagina Note a griglia SVG da 5 mm per ogni
lezione, compreso l export singolo. Uso e verifiche in
`docs/product/titoli-lezioni-note-pdf-2026-10-18.md`.

`shared/pdfExport.ts` definisce richieste, risultati e documenti di export.
`electron/main/pdfExport.ts` seleziona le derivazioni locali, ordina l'intero
corso e usa una finestra Electron nascosta con sessione temporanea separata.
`PdfExportDocument.tsx` riusa Markdown, KaTeX e Mermaid, attende il rendering e
applica `pdfExport.css` prima di printToPDF. Il salvataggio usa un temporaneo
nella destinazione scelta con dialogo nativo. Nessuna chiamata AI.
`PdfExportButton.tsx` e' presente nella lezione, in Focus e nell'archivio del
corso con scelta ITA/EN. Dispense mancanti segnalate, senza traduzioni implicite.

`src/utils/readingPosition.ts` conserva solo identita' e coordinate nel
localStorage del profilo Electron. `useReadingPosition.ts` condivide il punto
relativo al blocco Markdown tra drawer e Focus, distinto per lezione e lingua.
Un fingerprint del contenuto evita di riprendere una dispensa sostituita.
`FocusPdfViewer.tsx` usa pagina e coordinate relative per lezione e fingerprint
PDF.js, indipendentemente dal nuovo grant di accesso. Le posizioni restano
dopo la chiusura della lezione e il riavvio dell'app, fuori dalla pubblicazione.

`FocusWorkspace.tsx` offre il comando collettivo Mostra/Nascondi tutti gli schemi;
`useMermaidCollapseGroup` in `MermaidDiagram.tsx` sincronizza comandi collettivi
e individuali soltanto nella spiegazione Focus. SVG conservati, stato temporaneo
per lezione e nessun effetto sulla discussione o sui PDF. Il pulsante PDF nella
vista ordinaria è verificato per entrambe le lingue e ne descrive la destinazione.

`tests/integration/readingPositionScenarios.browser.tsx` verifica scroll,
lingue e cambio contenuto; `readingRestart.browser.tsx` verifica le due fonti
in due processi Electron distinti sullo stesso profilo temporaneo.
`npm run test:pdf-export`, dopo la build, usa `tools/run_pdf_export_regressions.cjs`
per esportare davvero PDF sintetici col renderer di produzione. Il controllo
include tre dimensioni di Mermaid, confronto dell'ingombro con le precedenti
regole, proporzioni e codice di fallback completo. `pdfExport.css` rimuove
gli spazi minimi della vista a schermo solo nei PDF, senza riscrivere i grafi.
`MermaidPrintContext` applica font e spaziatura dedicati alla stampa;
`src/utils/mermaidPrint.ts` stima la leggibilita su A4 e propone una disposizione
alternativa soltanto alla copia renderizzata dei flowchart troppo estesi.
I test PDF verificano anche layout alternativi e font effettivi tramite PDF.js;
le fonti e i grafi visualizzati nella lettura ordinaria restano invariati.
Il controllo
e' incluso in npm run check e CI Windows. Le regressioni di selezione e
permessi IPC sono in `tests/unit/pdfExport.test.ts`.
Uso e limiti: `docs/product/lettura-export-pdf.md`.

## Traduzione delle dispense

`electron/main/ai/translationIntegrity.ts` aggiunge confini temporanei alla
dispensa intera prima della richiesta Gemini e verifica risposta completa,
ordine delle sezioni ATX, livelli/numeri dei titoli, formule, codice, riquadri
e struttura Mermaid. I confini sono rimossi prima del salvataggio; la dispensa
italiana resta invariata. L'errore interrompe senza retry automatici e conserva
l'inglese precedente; nessun checkpoint EN o fallback a parti.
Regressioni in `translationIntegrity.test.ts`, `geminiPhaseB.test.ts` e
`archive.test.ts`. Confronto, scelta e limiti linguistici in
`docs/product/traduzione-dispense.md`.


`shared/qnaModelPolicy.ts` definisce la catena rapida delle domande, indipendente
dal modello delle dispense: Flash-Lite 3.5, Flash-Lite 3.1, Flash e riserve.
Il gestore centrale applica il passaggio immediato quando il modello non produce
risposta utilizzabile, entro budget e quote; primo chunk Q&A entro 20 secondi.
Contesto e slide restano identici, stream parziali non vengono mescolati.


La UI musicale visuale è separata in `MusicButton`, `SpotifyPanel`,
`SpotifyWorkspace`, `YoutubeLibrary`, `MusicArtwork`, `MusicIcon` e `music.css`.
`useSpotifyPlayer` coordina letture, polling visibile, selezione PC e comandi;
`shared/spotify.ts` contiene contratti e validazione URI/CDN. Il main conserva
la preferenza dispositivo nel profilo locale e gli scope nei token cifrati Spotify;
endpoint della libreria paginati e separati dal player. Artwork e metadata non
sono persistiti. `public/music/` contiene il wordmark ufficiale con attribuzione.
[Flusso e limiti](docs/product/musica-ui-2026-10-15.md).

Il vocabolario ha un campo unico per parole e frasi; le traduzioni locali sono
serializzate e ripartono da IT → EN a ogni apertura. `ToolSettingsContext`
collega vocabolario e musica alle sezioni di `SettingsModal` senza perdere la
bozza. `OfflineTranslationSettings` e `useOfflineTranslationStatus` gestiscono
modelli opzionali e osservazione dei download locali in corso, sostituendo la
precedente scheda `PhraseTranslator`. `musicPreferences` conserva soltanto
sorgente e tipo/pagina della libreria Spotify; il servizio player resta unico.
Il compositore Q&A controlla la disponibilità della selezione nel PDF.


## Cronologia e forecast dello studio (9 novembre 2026)

`shared/studyHistory.ts` definisce contratti, provenienza, calendario e indicatori;
`shared/studyForecast.ts` contiene la statistica pura. `shared/contentFingerprint.ts`
condivide l'impronta della fonte fra main e renderer.
`electron/main/studyHistory.ts` possiede journal locale, ACK idempotenti,
proiezioni compatibili, eventi nativi e completamenti recuperabili. I dati sono
nella cartella `study/` della libreria, mai nei file versionati.
`src/utils/studyHistoryClient.ts` serializza i batch e collega tracker e stimatore;
`StudyDayTimeline.tsx`/`studyDay.css` mostrano la giornata nella Dashboard.
Test dedicati in `studyHistory.test.ts`, `studyHistoryArchive.test.ts` e
`studyHistoryScenarios.browser.tsx`; misura sintetica in
`tools/benchmark_study_history.cjs`. Uso, contratti, recupero e limiti:
[cronologia e stima](docs/product/cronologia-stima-2026-11-09.md).

## Conservazione degli installer Windows

`tools/prepare_release.py` riusa il backup della versione precedente quando
i tre file sono identici e registra la provenienza del nuovo setup.
`tools/release_retention.py` gestisce anteprima, esclusioni, blocco tra
processi e rimozione delle sole coppie duplicate al termine di
`skills/lezionify-release/scripts/github_release.py verify`.
Regole e rapporti sono descritti in
[Conservazione automatica degli installer Windows](docs/publishing/aggiornamenti-windows.md#conservazione-automatica-degli-installer-windows).
I test isolati sono in `tests/python/test_release_retention.py`.
