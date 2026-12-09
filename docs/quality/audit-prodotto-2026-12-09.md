# Attuazione audit prodotto — 9 dicembre 2026

Mandato: applicare la review Antigravity `ux_ui_review_lezionify.md`, fornita
dall’utente dopo le tranche Windows 0.14.0 e 0.15.0. Il report originale e le
sue immagini restano nella cartella locale Antigravity; questo documento
conserva perimetro, risoluzioni e prove ripetibili senza percorsi personali.
Decisioni: D-0679–D-0685. Release 0.16.0 pubblicata e verificata.

## Raccomandazioni e risoluzioni

| Rilievo | Comportamento adottato | Verifica |
| --- | --- | --- |
| C01 | Revisione aggiornata immediatamente tra comandi Sessione; Invio segue «Salva e conferma». Conflitti esterni ancora rilevati. | Regressione Electron: prima `7,7` fallisce, dopo `7,8`; prova di conflitto esterno e submit del form valido. |
| C02 | Deep-link al corso da Setup, promemoria verso Sessione; date legacy conservate per recupero, nuove date in Sessione; griglia responsive e conferma prima di eliminare altri parziali. Preselezione di un corso attivo ancora da aggiungere. | Form Sessione e deep-link reale del componente a 900×640; controllo overflow. |
| C03 | Menu Altro anche nel Drawer per export/stampa/copia/manutenzione; sottolineatura visibile; un banner ENG compatto con dettagli espandibili. | Toolbar reale senza overflow e export IT/ENG dal menu nelle regressioni Electron. |
| C04 | Nuova domanda generale da elenco e stato vuoto Q&A; selezione da tastiera nel reader. Creare un thread è un’operazione locale. | Azione Q&A vuota attivabile, suite Q&A e reader. |
| C05 | Il controller di lettura cede Escape a dialoghi, menu e popover visibili; timer, import, corsi e incolla hanno chiusura propria. | Scenario overlay sopra reader: prima Esc conserva il reader; senza overlay Esc lo chiude. Suite Focus e pause. |
| C06 | Dizionario visibile in entrambi i reader; ripresa filtrata per corso e registrata solo dopo cinque secondi nel testo caricato. | Suite dizionario, lettura e ripresa; nessun aggiornamento dal solo Info/gestione. Il tempo di permanenza è una soglia ergonomica, non una misura di comprensione. |
| C07 | Sidebar e Ctrl+M condividono un solo stato e un solo overlay Memo; la pagina duplicata è rimossa. | App reale: un deck, shortcut di toggle, Esc e conservazione della Sessione sottostante. |
| C08 | Dirty globale AI/sync con footer persistente tra schede, conferma di scarto, chiave in attesa inclusa al salvataggio. Bluetooth dichiara il pulsante dedicato. | Hook e componente reali: chiave digitata salvata, cambio modello→Studio, salvataggio visibile e chiusura annullata. |
| C09 | Ripasso, Consulta il corso, Raccolte e Studiata coerenti. Raccolte fuori da Materie; Scatola esami scorre alla sezione e copertura apre sempre i materiali. | Suite navigazione, raccolte e RAG; aria-label con materiale e stato. |
| C10 | USB diretto con link secondario a Ripasso; audio con titolo, confidenza oraria e consenso AI per importazione; slot video dai corsi. | Suite USB/Ripasso/video e import locale reale su archivio temporaneo: nessun accodamento con `false`, accodamento esplicito con `true`. |
| C11 | Il backend risolve gli ID dal corso richiesto; lista vuota non diventa archivio intero; dettagli tecnici chiusi per default. | Prova backend di corso vuoto, Senza corso e archivio globale, senza chiamate AI. |
| C12 | Selettore dispense IT/ENG in Ripasso con eredità del corso e snapshot locale; accredito lettura solo su pulsante, conferma senza corso. | Nessun accredito automatico, accredito esplicito e conservazione della fonte di una sessione dopo cambio riferimento. |
| C13 | Stato materiale/studio nell’aria-label; footer separati in editor esame e rigenerazione, assegnazioni persistenti, annulla e stato nel footer PDF. | Finestre minime, suite PDF e Sessione, controlli statici e schermate sintetiche. |

## Prove e artefatti

- `node tools/run_hook_regressions.cjs --product-audit-only`: regressioni mirate
  React/Electron con API sintetiche e finestre reali. Lo stesso scenario è incluso
  nel runner completo, senza sopprimere scenari precedenti.
- `node tools/run_hook_regressions.cjs --december4-only`: navigazione fra workspace,
  Memo nei dialoghi nativi, calendario, giorni liberi, tablet, formule e recupero.
- Unitari: `manualAudioImport.test.ts`, `repetition.test.ts`,
  `lectureRowStatus.test.ts`; gate completo della procedura release.
- Catture locali ignorate in `local-artifacts/product-audit/screenshots/`,
  comprese `audit-drawer`, `audit-drawer-900`, `audit-settings-dirty`,
  `audit-session-editor-900`, `audit-course-900`, `audit-audio-900`.

I test preesistenti che attendevano «Altro», «Completata», la scelta USB
intermedia e l’accredito automatico sono stati aggiornati ai comportamenti
deliberatamente modificati, mantenendo le verifiche di persistenza, ripresa,
fonti originali e assenza di chiamate AI all’apertura.

## Limiti

H01–H02 restano ipotesi da validare e non avviano nuove funzioni. Non sono stati
usati dati personali o credenziali reali per i collaudi, né invocati servizi AI
remoti. Restano distinti hardware USB/Bluetooth reale, qualità dei modelli,
NVDA/WCAG completa e upgrade su Windows temporaneo. Le dispense nel Drawer
mantengono il proprio layout; slide affiancate e divisori restano in Full Focus.


## Aggiunte prima della pubblicazione (D-0681)

- Ordine accessi nel quadrato Studio: USB / Ripasso, Pausa / Tablet-libro.
- `sessionCalendarSummary.ts` segmenta gli impegni solo ai confini della settimana
  o del mese. Etichette a capo, corsie per sovrapposizioni e clic verso la gestione
  esistente. Le date e i flag di esclusione non cambiano.
- Il sotto-conteggio dei Prossimi esami parte dal giorno successivo all’ultima
  data precedente scelta ancora futura; in assenza di tale data non compare.
  Esclude giorni senza studio, alternative ed esiti pendenti. Se ci sono più
  esami nella data precedente ne mostra tutti i corsi.
- Sette test unitari dedicati e scenari React reali a 1280×820 e 900×640.
  Catture `audit-calendar-events`, `audit-calendar-events-900`, `audit-sidebar-order`.

Il primo gate ha evidenziato contaminazione della fixture Ctrl+L da parte di un
ridimensionamento appena aggiunto: la sezione restava corretta ma cambiava la
frazione letta. Spostando il solo ridimensionamento nel nuovo scenario dedicato,
la suite completa e il riavvio passano con le stesse asserzioni di allineamento.
La prova responsiva non è stata soppressa (D-0680). Il giro con tutte le catture
opzionali ha raggiunto il timeout; le catture mirate sono state verificate a parte.


Il gate successivo ha superato 1.095 unitari in 105 file, suite React/Electron con
riavvio e build, fermandosi nel percorso separato Raccolte su una lettura storica
ancora in corso dopo 250 ms. Un ritardo controllato di 450 ms riproduce il problema
del test: il runner ora attende documento e comando abilitato, conservando
attivazione, riavvio e contatori AI. Aggiornati anche i selettori della prova
compilata rimasti su «Altro» e sul vecchio bivio USB (D-0682).


Un ulteriore arresto nella prova screenshot ha lasciato «Salvataggio…» prima
dell’errore sintetico: la PNG della fixture veniva codificata dentro il callback
del ritaglio. Ora i byte sintetici sono pronti prima del trascinamento, senza
variare runtime, timeout o asserzioni. La prova mirata su errore, retry, PNG nativa
e annullamento passa; il limite produttivo di otto secondi resta coperto da
`screenshotSourceTimeout.test.ts` (D-0683).


## Esito finale della preparazione 0.16.0

`release-20261209-151315`: gate completo verde con 1.095 unitari in 105 file,
React/Electron con riavvio, raccolte, Sessione compilata e PDF reali. Build unica,
packaging, validazione asset e payload NSIS superati. Il report originale resta
`complete: false`: l’ultimo passo cercava le vecchie etichette della consultazione.
Corretto il solo verificatore (D-0684), `verify_installer.cjs` sul medesimo backup
con `--app-update` passa: 386 file identici alla build, tre backup integri,
updater e assenza di dati privati verificati. Evidenza locale supplementare in
`release-20261209-151315/final-verification.json`; nessun binario ricostruito.
Identità Windows AuditShell superata; firma effettiva `NotSigned`.

Pubblicazione completata: [v0.16.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.16.0),
commit dei binari `7f9ad626e4b0540ee6f79e5944a16161224553cc`. I tre asset
sono verificati tramite digest API; tag, latest e manifesto pubblico anonimo
identico confermati dall’helper della skill. Hash e dimensioni nel
[registro pubblicazione](../publishing/aggiornamenti-windows.md).
