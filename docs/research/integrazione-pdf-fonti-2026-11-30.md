# Integrazione PDF: verifica delle API Gemini

Verifica documentale: 30 novembre 2026. Sola ricerca su fonti primarie;
nessuna chiamata di inferenza, invio di PDF personali o prova di qualità.
Le proposte sotto non costituiscono una scelta implementativa approvata.

## Capacità e limiti verificati

Gemini legge struttura, testo e contenuti visivi dei PDF. La documentazione
attuale indica 50 MB per file e 1.000 pagine per PDF; i limiti valgono anche
per il file completo quando se ne selezionano solo alcune pagine. Le pagine
vengono renderizzate dal provider. È quindi possibile analizzare pagine
complete senza estrarre prima ogni oggetto immagine. Questa capacità non
dimostra che il modello localizzi correttamente ogni figura.
[Document understanding](https://aistudio.google.com/docs/document-processing#technical-details).

Per Gemini 4/3 la guida alla risoluzione indica circa 280/560/1.120 token
visivi per immagine a low/medium/high e 2.240 a ultra_high. Per pagina PDF
indica 280/560/1.120; PDF medium è il default. Sono allocazioni indicative,
dipendenti da modello e modalità. La risoluzione si può scegliere per
singolo contenuto.
[Media resolution](https://aistudio.google.com/docs/media-resolution#token-counts).

Le pagine ufficiali presentano una differenza da verificare prima del pilota:
la tabella media-resolution scrive «+ Native Text», mentre document-processing
specifica che nel trattamento PDF predefinito, senza opzioni processing,
il testo nativo accompagna le immagini senza costo token aggiuntivo. Non
sommare automaticamente il testo né garantire una tariffa fissa per pagina:
misurare i metadati d'uso sulla rotta API effettivamente adottata.
[Document understanding](https://aistudio.google.com/docs/document-processing#tokens-and-billing),
[Media resolution](https://aistudio.google.com/docs/media-resolution#token-counts).

Structured Outputs supporta un sottoinsieme di JSON Schema. Schemi grandi
o profondi possono essere rifiutati; alcuni vincoli, inclusa l'unicità degli
elementi, non sono imposti dal decoder. La correttezza semantica resta da
validare nell'applicazione. Per questa funzione servono controlli locali su
ID conosciuti, assenza di duplicati, coordinate valide, revisione della fonte
e corrispondenza delle ancore. Un JSON formalmente valido può associare la
figura sbagliata al paragrafo.
[Structured outputs](https://aistudio.google.com/docs/structured-output#limitations).

## Prezzi e stima trasparente

Il listino ufficiale riporta entrambi i nomi presenti nel log:

| Modello, Standard a pagamento | Input USD / milione token | Output USD / milione token, thinking incluso |
| --- | ---: | ---: |
| gemini-4-hydrogen | 1,50 | 7,50 |
| gemini-3.8-flash, fino al 31 dicembre 2026 | 0,75 | 3,75 |
| gemini-3.8-flash, dal 1 gennaio 2027 | 1,50 | 7,50 |

Questi sono prezzi verificati il 30 novembre, non una previsione di spesa
personale. Quote gratuite e disponibilità dipendono dall'account; il listino
distingue anche il trattamento dei dati fra livelli gratuito e a pagamento.
[Pricing Hydrogen](https://aistudio.google.com/docs/pricing#gemini-4-hydrogen),
[Pricing Flash](https://aistudio.google.com/docs/pricing#gemini-3.8-flash).

Formula per il progetto: costo USD = somma, su tutte le chiamate effettive,
di (token input × tariffa input + token output fatturabili × tariffa output)
/ 1.000.000. Comprendere thinking, retry e riparazioni; evitare di stimare
il costo dal solo numero di immagini.

Esempio puramente ipotetico: 30 figure singole high valgono circa 33.600
token visivi. Assumendo complessivamente altri 20.000 token input per
istruzioni, descrizioni e contesto, e 8.000 token output fatturabili per
catalogazione e abbinamento, senza retry, la stima è circa 0,1404 USD con
Hydrogen o 0,0702 USD con Flash alle tariffe correnti. I conteggi di testo
e output sono assunzioni, non misure delle lezioni dell'utente. Né prezzo
né numero di chiamate consentono di dedurre una durata affidabile.

## Conseguenze progettuali da provare

Queste sono inferenze tecniche da sottoporre a confronto sperimentale:

- Quattro immagini nello stesso collage condividono il budget visivo del
  contenuto: potrebbero ridurre i token, ma rendono più piccoli testo e assi.
  Quattro immagini separate nella stessa richiesta conservano quattro ID e
  risoluzioni indipendenti, senza richiedere quattro chiamate.
- Non imporre A4 o quattro figure per pagina. Preferire ritagli singoli
  leggibili, con pagina intera come contesto e ripiego quando il ritaglio
  perde legenda, formule o relazioni. Il collage può essere un'anteprima locale.
- Per descrivere una figura, provare titolo della lezione, titoli delle sezioni
  e testo della slide; aggiungere estratti pertinenti se ambiguo. L'intera
  dispensa in ogni lotto aumenta l'input ripetuto. Non è dimostrato che il
  contesto lungo riduca in generale l'intelligenza del modello.
- Seconda fase: confrontare catalogo e blocchi della dispensa usando ID locali
  stabili, con possibilità di nessun abbinamento. Conservare l'immagine per
  una verifica visiva mirata dei casi ambigui: la sola descrizione può omettere
  dettagli decisivi. Riutilizzare la mappa italiana per l'inglese soltanto con
  corrispondenza verificata dei blocchi.
- Misurare sul pilota copertura delle figure utili, ritagli completi, precisione
  degli abbinamenti, token effettivi, retry, tempi attivi e attese. Confrontare
  gli stessi casi con pagina intera, ritagli singoli e collage prima di scegliere.

Le nuove opzioni di selezione server delle pagine sono documentate dal
provider, ma vanno verificate con l'SDK e la rotta già usati dall'app prima
di inserirle nel piano: la disponibilità documentata non dimostra compatibilità
del codice corrente.
[Annuncio file slicing del 23 novembre 2026](https://blog.google/innovation-and-ai/technology/developers-tools/file-slicing-controls/).
