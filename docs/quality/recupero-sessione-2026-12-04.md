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

## Esito e blocchi di pubblicazione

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

**Release 0.12.2 preparata nei sorgenti, non pubblicata.** Nessun installer
0.12.2 rigenerato. La 0.12.1 pubblica resta invariata. Per riprendere: risolvere
la disponibilità dei controlli nativi, ottenere il gate completo verde con
`npm run release:local`, quindi seguire commit/push e pubblicazione verificata.

Versione rinumerata da 0.13.0 a 0.12.2 su istruzione esplicita dell’utente,
senza modifiche al codice applicativo. I log storici dei collaudi restano
identificati con la precedente versione preparatoria; entrambe le versioni
non sono state distribuite. L’ultima release pubblica verificata resta 0.12.1.
