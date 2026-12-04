# Recupero dispense e strumenti di Sessione — 4 dicembre 2026

## Perimetro

Richiesta: distinguere note esame assenti/fallite e recuperarle separatamente;
rendere leggibile e riprendibile l'ENG; scala storica del grafico settimanale;
avviso internet dopo tre minuti; menu esclusivo; appunti di Sessione indipendenti.

## Verifiche mirate

- `tests/unit/december4Features.test.ts`: proporzioni 25% rispetto al record storico,
  record sotto un'ora al 100%, fluttuazioni/reconnessioni/sospensione, checkpoint
  ENG su disco dopo errore e ripresa senza rigenerare sezioni valide, invalidazione
  sulla fonte nuova, persistenza separata di Memo e Sessione, distinzione esame
  assente/fallito senza perdere la dispensa.
- `tests/unit/archive.test.ts`: recupero delle sole note dopo errore, corpo ITA e
  trascrizione invariati, ENG precedente conservato e segnalato da aggiornare.
- `tests/integration/december4Scenarios.browser.tsx`: schede appunti con salvataggio
  e riapertura, progressi e comandi di recupero, 42 cambi di sezione fra le sette
  destinazioni del menu con verifica di unicità, assenza di inert e hit test sui
  pulsanti, grafico e animazione internet.
- Screenshot sintetici locali in `local-artifacts/december4-ui/`, esclusi da Git.
  Nessuna modifica o chiamata AI sul materiale personale.

## Limiti

I test Gemini sono sintetici; nessuna valutazione automatica di fedeltà semantica.
La soglia internet usa campioni continui, non conta la sospensione e notifica una
volta per interruzione. Un blocco di entrambe le destinazioni può apparire come
assenza internet. Le dispense storiche non vengono riclassificate automaticamente.
La preparazione finale della release usa il gate completo documentato nella skill.

## Esito iniziale e blocchi prima della diagnosi successiva

- Suite completa: 99 file, 1.051 test unitari passati. Dopo la correzione della
  seconda sonda HTTPS, ripetuti i dieci test mirati di recupero, preferenze,
  persistenza e connessione: tutti passati.
- Passati inventario, TypeScript, lint, periodi Android, RAG retrieval, 52 test
  Python, benchmark Node, updater reale/UI, build di produzione, raccolte,
  Sessione compilata con riavvio ed esportazioni PDF reali.
- Sonde reali: Google e Cloudflare restituiscono 204. Il precedente endpoint
  Microsoft restituiva `ERR_TLS_CERT_ALTNAME_INVALID`; sostituito senza
  disabilitare la verifica dei certificati (D-0660).
- Gate completo `release-20261204-162222` fermo su controllo Bluetooth nativo.
  Riproduzione isolata: `BluetoothFindFirstDevice` fallisce con Win32 6
  (handle non valido); servizio `bthserv` in esecuzione. Nessuna modifica ai
  dispositivi o ai servizi. Richiesta all'utente la verifica del Bluetooth.
- Suite Electron generale fermata su screenshot (`Salvataggio…` senza ritorno
  dell'errore sintetico); isolamento successivo fermo sul test di avanzamento
  audio locale. Quest'ultimo fallimento è riprodotto anche su una copia isolata
  del commit della 0.12.1, con le stesse dipendenze installate. Non attribuito
  alle nuove funzioni; non modificati timeout o asserzioni per farlo passare.
- Tutti i 42 cambi di sezione e gli scenari delle nuove funzioni passano nel
  comando mirato `node tools/run_hook_regressions.cjs --december4-only`.
- Log, diagnostica e confronto storico sono negli artefatti locali ignorati:
  `dec4-independent-checks.*`, `dec4-build-checks.*`, `diagnose-bt-dec4.cjs`,
  `dec4-baseline/`. Non contengono materiali dell'archivio personale.

**Stato iniziale: release 0.12.2 preparata nei sorgenti, non pubblicata.** Nessun installer
0.12.2 rigenerato. La 0.12.1 pubblica resta invariata. Per riprendere: risolvere
la disponibilità dei controlli nativi, ottenere il gate completo verde con
`npm run release:local`, quindi seguire commit/push e pubblicazione verificata.

Versione rinumerata da 0.13.0 a 0.12.2 su istruzione esplicita dell’utente,
senza modifiche al codice applicativo. I log storici dei collaudi restano
identificati con la precedente versione preparatoria; entrambe le versioni
non erano state distribuite. In quel momento l’ultima release pubblica era 0.12.1.

## Risoluzione dei blocchi nativi — D-0663

- Bluetooth: confronto read-only sullo stesso PC fra ricerca globale (Win32 6)
  ed enumerazione delle radio con handle espliciti (elenco valido). Il controllo
  ufficiale invariato `npm run test:device-notices` passa dopo la correzione.
  Ogni handle di radio e query viene chiuso; errori diversi da fine enumerazione
  continuano a segnalare indisponibilita. Nessun dispositivo o servizio modificato.
- Audio: misura del caso rosso: `currentTime=0`, `duration=1`, `paused=false`,
  `ended=false`, `readyState=4`. La stessa prova con uscita di test Chromium
  passa, senza sostituire HTMLMediaElement.play/pause o le asserzioni. Il flag
  resta nel solo runner; l'app usa ancora normalmente l'uscita audio del PC.
- Screenshot: anche cattura nativa, ritaglio migliorato, errore, retry e annullamento
  passano con il collaudo indipendente dall'uscita fisica. Aggiunto inoltre un test
  prima rosso e poi verde sul caso di ritaglio che non termina: dopo otto secondi
  si usa la cattura nativa; un risultato tardivo non sostituisce il fallback.
- Nessun timeout o criterio di successo dei test preesistenti e stato allentato.
  La resa acustica dell'hardware personale resta fuori dal test di persistenza.

Riferimenti primari per le scelte:
[enumerazione radio e chiusura handle Microsoft](https://learn.microsoft.com/en-us/windows/win32/api/bluetoothapis/nf-bluetoothapis-bluetoothfindfirstradio),
[uscite audio di prova nel codice Chromium](https://chromium.googlesource.com/chromium/src/+/HEAD/media/base/media_switches.cc).

## Esito finale — pubblicazione verificata 0.12.2

Tutti i blocchi iniziali risolti: gate completo verde sulla build definitiva,
100 file e 1.053 test unitari, 52 Python, 55 Node e tutti i controlli desktop.
Preparazione `local-artifacts/release-20261204-171425/report.json` completa,
cinque passaggi con codice zero, build unica riutilizzata per il setup.
Payload NSIS verificato senza installare l'app, 386 file build confrontati,
tre backup verificati, runtime e funzioni verdi, nessun materiale privato.
AuditShell passato; firma effettiva `NotSigned`.

[0.12.2 pubblicata e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.12.2)
dal commit `c962be7620bf2744bc2c6cb5f22f2e0d076f9c8c`, presente sul remoto.
Setup, blockmap e manifesto caricati con dimensioni e SHA256 corrispondenti
ai locali; manifesto pubblico anonimo identico byte per byte.
Hash e limiti Windows nel [registro distribuzione](../publishing/aggiornamenti-windows.md).
Non sono richieste azioni dell'utente per i blocchi iniziali. Nessuna
installazione automatica sull'app personale.
