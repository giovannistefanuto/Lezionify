# Dieci priorità UI/UX — 8 dicembre 2026

## Stato e riferimenti

Lista richiesta e salvata dall'utente dopo la rivalutazione dell'interfaccia.
Le voci sono proposte da affrontare in futuro: il salvataggio non avvia
implementazione, collaudi applicativi o release e non cambia l'ordine della
Coda LISTA_ORDINE. Riferimento generale: voce 128; il flusso Sessione è collegato
anche alla voce 163 di [Idee future](../product/idee-future-2026-10-13.md).

Base del confronto: [audit del 21 ottobre](audit-ux-ui-2026-10-21.md),
[interventi del 22 ottobre](../product/interventi-2026-10-22.md), codice e nuove
schermate sintetiche dei componenti reali in Electron al commit `6b55456`.
I tredici rilievi originali risultano già affrontati: non vengono riproposti
come tredici problemi aperti. Resta valido il criterio generale di interazioni
prevedibili e priorità al contenuto di studio.

Ctrl+M nei dialoghi e chiusura del timer tablet sono già corretti nei sorgenti
dell'8 dicembre: [comportamento e verifiche](tablet-memo-2026-12-08.md).
Le modifiche ai sorgenti restano distinte dall'app installata, senza nuova release.

## Lista ordinata per beneficio stimato nell'uso quotidiano

1. [x] **Semplificare l'inserimento e la modifica degli esami in Sessione.**
   Rendere evidente «Aggiungi esame» e accompagnare fino al calendario
   utilizzabile. Piani alternativi, conferma, parziali, esclusioni ed esiti
   dovrebbero comparire quando servono, senza dover capire tutto il modello
   prima di iniziare. È la priorità più forte, anche considerando la
   segnalazione precedente dell'utente nella voce 163.

2. [x] **Mettere «Riprendi lo studio» al centro della schermata iniziale.**
   Offrire un accesso diretto all'ultima lezione, nella lingua e nel punto
   lasciati. La posizione viene già conservata: manca un ingresso altrettanto
   evidente che eviti di cercare nuovamente il materiale nell'archivio.

3. [x] **Distinguere meglio «materiale pronto» da «lezione studiata».**
   Nell'elenco convivono badge IT/ENG e simboli di avanzamento. Affiancare
   indicazioni brevi come «ENG mancante» e «Da studiare / In corso / Studiata»,
   così una spunta non sembra certificare anche la completezza della dispensa.
   Conservare tooltip e nomi accessibili già presenti.

4. [x] **Alleggerire Focus quando sono aperti slide e Q&A.**
   Le nuove funzioni hanno nuovamente aumentato la densità delle barre.
   Tenere immediati i comandi frequenti, raccogliendo esportazione,
   rigenerazione e riparazioni in un menu secondario; ogni zoom dovrebbe
   avere un destinatario chiaramente riconoscibile. Conservare zoom
   indipendenti e divisori già disponibili.

5. [x] **Riorganizzare la navigazione intorno alle attività.**
   Rendere più riconoscibili studio, archivio, pianificazione, domande e
   strumenti. Valutare nomi visibili come «Consulta il corso» per RAG e
   «Ripasso» per RIPETERE; tablet/libro dovrebbe essere facilmente
   raggiungibile come modalità di studio. Questi nomi sono proposte da
   validare, non rinomine già approvate o implementate.

6. [x] **Mostrare nella pipeline soprattutto cosa serve fare adesso.**
   Prima lezioni pronte, incomplete o bloccate; poi dettagli tecnici.
   Rendere inequivocabile il significato dei conteggi e la differenza tra
   interrompere dopo l'attività corrente e svuotare la coda, collegando
   direttamente i recuperi già disponibili. Il conteggio generale attuale
   comprende anche attività fallite, bloccate e saltate: non confonderlo
   con un tasso di successo.

7. [x] **Semplificare il pannello dei materiali del corso.**
   La Sala di consultazione è già migliorata e va conservata. Nella gestione
   fonti, separare «Aggiungi materiale» e «Materiali da controllare» da indice,
   derivazioni, spazio e numerazione avanzata. Conservare il compositore
   separato dallo storico e le informazioni su copertura e invio esplicito AI.

8. [x] **Suddividere le Impostazioni generali e chiarire quando salvano.**
   Oggi raccolgono molte funzioni diverse: studio, AI, telefono, aggiornamenti,
   pubblicazione e notifiche. Servono gruppi più mirati e una distinzione
   evidente tra preferenze salvate subito e modifiche che richiedono
   «Salva impostazioni».

9. [x] **Dare alle Statistiche una gerarchia più utile alle decisioni.**
   Prima ciò che aiuta a organizzare oggi e i prossimi esami, poi
   approfondimenti. Distinguere chiaramente tempo registrato in Focus,
   tempo dichiarato tablet/manuale, avanzamento e previsione, mantenendo
   i grafici settimanali e la scala storica già corretti. Non modificare
   pesi o stime senza dati adeguati.

10. [x] **Tenere visibili conferma e stato del salvataggio nei moduli lunghi.**
    Nell'importazione video, per esempio, il pulsante finale richiede di
    scorrere. Una zona d'azione stabile con conferma, annullamento e riepilogo
    renderebbe il percorso più chiaro, conservando la distinzione tra
    importazione locale ed elaborazione AI. Verificare finestra minima,
    zoom e tastiera: il comando attuale esiste ed è raggiungibile scorrendo.

## Limiti della valutazione

L'ordine esprime beneficio stimato, non facilità di implementazione né
frequenza misurata con utenti. Sono priorità progettuali motivate, non dieci
bug tutti dimostrati. Ripresa dalla Home e nomi di navigazione sono proposte;
le Impostazioni sono state valutate soprattutto dal codice. Le schermate
sintetiche non costituiscono un collaudo con nuovi utenti o una certificazione
di accessibilità; NVDA e verifiche complete di contrasto/reflow restano distinti.

Le acquisizioni del confronto sono state conservate localmente in
`%TEMP%/lezionify-ux-review-20261208/`, senza dati personali e senza inserirle
nel repository. Il percorso mirato Electron `--december4-only` è passato;
il runner completo con numerose catture ha raggiunto il timeout durante
l'acquisizione e non è dichiarato come gate superato per questa valutazione.
