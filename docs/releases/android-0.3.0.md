# Lezionify Android 0.3.0

## Novità

- **Nuovo widget `Lezionify Elaborazione`:** mostra stato della pipeline, tempo trascorso dall'avvio (o durata finale), avanzamento complessivo (`fatte`/`mancanti`/errori), lezione in corso, conteggi separati per **Trascrizioni**, **Dispense / Schemi** e **Traduzioni ENG** ed eventuali import in attesa della coda successiva.
- **Vista dettaglio nell'app:** il pulsante `Elaborazione · stato coda` in `MainActivity` (o un tap sul widget) apre il riepilogo completo con aggiornamento manuale.
- **Aggiornamento coordinato:** il pulsante di aggiornamento su qualsiasi widget (`Statistiche`, `Memo`, `Elaborazione`) o dall'app aggiorna tutti e tre i widget dalla stessa copia cifrata locale.

## Dati e compatibilità

- Stesso pacchetto `it.lezionify.mobile`, stessa firma di sviluppo della `0.2.0` (`versionCode` 5, `minSdk` 26, `targetSdk` 35, sola permission `INTERNET`).
- Il campo `processing` nello snapshot v1 è opzionale e disattivato di default sul PC: i vecchi snapshot senza `processing` restano compatibili e mostrano l'avviso di attivazione.
- Nessuna installazione automatica sul telefono personale.
