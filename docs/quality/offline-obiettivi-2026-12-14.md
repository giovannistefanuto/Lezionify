# Offline, obiettivi e stime locali — 14 dicembre 2026

Perimetro: le sei richieste concordate nella chat, D-0702–D-0704, release 0.22.0.

| Richiesta | Implementazione | Verifica |
| --- | --- | --- |
| Offline senza secondo riquadro tagliato | Viste Timer / Aggiungi minuti, corpo scrollabile indipendente, dati del modulo conservati | React/Electron a 1440, 768 e 390 px, nessun overflow del dialogo; inserimento e cambio vista |
| Ctrl+T in Offline | Portale nel dialogo modale nativo, stesso host per le impostazioni | Input focalizzato, impostazioni reali aperte e richiuse, Escape nativo chiude solo il traduttore |
| Riduci preferibile a Chiudi | Pulsante primario Riduci e continua, chiusura secondaria | Timer ancora attivo nel controllo ridotto, nessun comando stop |
| Obiettivo di oggi | Riga sul paragrafo per testo pesato, metà/fine e frazioni del residuo; menu, storico e ripresa giornaliera | Persistenza anteprima/Focus, sostituzione, annullamento, ripresa giorno precedente, allineamento lingua, spazio finale |
| Focus primario in anteprima | Pulsante primario anche flottante; strumenti secondari raggruppati | Scenario prodotto reale a 900 px, toolbar senza overflow |
| Parole come aiuto alle stime | Correttivo 0.85–1.15 subordinato al modello esistente, validazione su lezioni separate | Campioni sintetici con e senza segnale, dati insufficienti, retrocompatibilità e lingue della stessa lezione non contate come lezioni indipendenti |

Le regressioni dedicate sono `tests/unit/studyGoalsAndLexical.test.ts` e
`tests/integration/studyGoalsScenarios.browser.tsx`, integrate nel gate completo.
Comando mirato: `node tools/run_hook_regressions.cjs --study-goals-only`.
I test di ripresa Markdown e del dizionario sono stati eseguiti anche separatamente.
Le catture correnti sono locali e ignorate in `local-artifacts/study-goals-ui/`.

Il completamento automatico conta solo eventi di studio accreditato per la
lezione corretta, con Focus attivo e finestra visibile/focalizzata. Una pausa,
un menu, il traduttore, il ritorno della riga nello schermo o uno stallo
interrompono il conteggio. Le prove simulano il clock per verificare 29 e 30
secondi senza attendere fisicamente; Escape è inviato anche dal runtime Electron.
La riga non entra negli indici dei blocchi per la ripresa della lettura né nei
campioni di testo dell’estimatore. La pausa e il completamento non ricreano lo
spazio finale e non alterano lo scroll.

Lo storico è locale al profilo, per lezione e limitato alle ultime 500 voci;
mostra le 15 più recenti ed esclude i sostituiti dal rapporto. Il completamento
manuale si può annullare sull’obiettivo corrente. Un allineamento linguistico
incerto o una fonte modificata richiedono un riposizionamento esplicito.

Il lessico non sostituisce lunghezza, ritmo personale, numeri/formule o EWMA.
Senza almeno 40 paragrafi su 5 lezioni o senza miglioramento di almeno il 5%
resta neutro. I fattori appresi sono ridotti e il moltiplicatore è limitato al
15% in entrambe le direzioni. I campioni vecchi restano utilizzabili e non
vengono ricostruite parole dai dati storici. Gli hash locali non sono una
protezione crittografica del testo; nessuna parola o dispensa è inviata online.

I test misurano visibilità/esposizione, non comprensione. Nessuna chiamata AI
reale, modifica delle fonti o installazione sul profilo personale. Upgrade su
Windows temporaneo, UAC, SmartScreen, hardware reale e NVDA restano non collaudati.
Gli esiti del gate e gli asset finali sono registrati nella procedura Windows.
