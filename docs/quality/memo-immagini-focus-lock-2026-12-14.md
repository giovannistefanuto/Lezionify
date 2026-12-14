# Memo immagini e residuo in Focus Lock — 14 dicembre 2026

A: incolla immagini nella lista Memo con riferimenti numerati, miniature locali e
copia completa verso la chat. L’utente ha scelto esplicitamente un solo incolla
con Memo.txt e immagini, dopo aver verificato che Chromium con file presenti
non inserisce anche il testo nel messaggio.
B: tempo residuo fino alla fine della lezione nel pannello Focus Lock, derivato
soltanto dal modello esistente, conservato in pausa e invalidato su cambio fonte,
lezione, lingua o preferenza. Nessuna nuova chiamata AI o dipendenza.

| Verifica | Esito mirato |
| --- | --- |
| Incolla multiplo, marcatori e miniature | Passato con componenti React reali e PNG sintetici |
| Persistenza metadati al riavvio del servizio | Passato con ArchiveService e file temporanei |
| Riavvio componente e lettura immagini PNG | Passato con store immagini reale Electron |
| Copia completa e incolla Chromium nativo | Passato: Memo.txt e due PNG ricevuti nello stesso evento paste |
| Copia solo testo e filtro per gruppo | Passato; il gruppo non esporta immagini degli altri gruppi |
| Numerazione, eliminazione gruppo e rimozione | Passato; riferimenti mantenuti coerenti e numeri non riutilizzati |
| Formati e riferimenti invalidi | Rifiutati SVG, percorsi arbitrari, numeri duplicati e riferimenti orfani |
| Residuo Focus Lock | Valore dal modello, congelato in pausa, nessun minuto senza dati e invalidazione al cambio lingua |
| Memo preesistenti | Regressioni memo/log/export e unitari compatibili |

Scenario integrato nel gate: `memoImagesScenarios.browser.tsx`, richiamabile con
`node tools/run_hook_regressions.cjs --memo-images-only`. Il runner usa dati
sintetici in un profilo temporaneo e ricostruisce una copia della clipboard per
ripristinarla dopo il test nativo. Il primo tentativo di ripristino, basato su
ClipboardItem restituiti direttamente da read, è fallito: l’incidente è stato
comunicato nella chat e corretto ricreando e verificando gli oggetti prima di
scrivere fixture negli appunti. Le copie successive hanno ripristino verificato.

Catture locali ignorate in `local-artifacts/memo-images-ui/`. Nessuna immagine
personale o chiamata AI reale usata nei collaudi. La compatibilità di ogni chat
esterna non è verificata; il testo è incluso in Memo.txt per evitare perdite nel
singolo incolla di file. Le copie di esportazione e gli originali restano locali.
Upgrade su Windows temporaneo, UAC, SmartScreen e NVDA non collaudati.

Nel primo gate completo la nuova fixture lasciava API di copia aggiunte al mock
condiviso: la successiva regressione CopyGuard di ottobre usava involontariamente
il backend nativo temporaneo. Ripristinate anche le proprietà inizialmente
assenti; lo scenario mirato include ora la successiva suite CopyGuard per
verificare l’isolamento oltre al flusso immagini.

Gate completo finale e cinque fasi della preparazione
`local-artifacts/release-20261214-181207/report.json` superati: 1.132 unitari in
111 file e tutte le integrazioni previste. Release pubblica v0.23.0 verificata
con asset identici e manifesto pubblico anonimo identico; D-0708. Nessuna
installazione sul profilo personale.
