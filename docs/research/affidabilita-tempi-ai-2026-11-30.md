# Affidabilità e tempi AI osservati in Lezionify

Analisi del 30 novembre 2026, esclusivamente offline: zero richieste ai provider,
nessuna chiave letta, nessuna modifica a pipeline o modelli. I numeri descrivono
l'utilizzo registrato su questo computer, non la disponibilità globale di Gemini.

## Campione e riproducibilità

Snapshot del log dal **20 novembre, 14:16:39**, al **30 novembre, 12:59:26**
(Europe/Rome): 8.311 righe, 4.456.468 byte; zero righe malformate o duplicate.
Il periodo comprende otto giorni con richieste osservate. Non esistono sonde
nei periodi senza richieste: nessun calcolo di uptime continuo o di intervallo
medio fra disservizi sarebbe giustificato.

SHA256 dello snapshot:
`31318b480be31426cccb7c98590a60fe623f8227677e1587eeb79c19a30b000e`.

Input privato conservato soltanto in
`local-artifacts/ai-history-20261130/input-app.log`, ignorato da Git.
Aggregati senza titoli, contenuti, identificativi di lezioni/richieste o chiavi:
`local-artifacts/ai-history-20261130/aggregate.json`.
Calcolo riproducibile con il solo runtime Python locale già disponibile:

```powershell
python tools/analyze_ai_history.py --log local-artifacts/ai-history-20261130/input-app.log --output local-artifacts/ai-history-20261130/aggregate.json
python -m unittest discover -s tests/python -p test_analyze_ai_history.py -v
```

Il [metodo](metriche-ai-metodo-2026-11-30.md) documenta le fonti del codice e
la distinzione fra tentativi, richieste, fasi e lezioni. Lo
[script](../../tools/analyze_ai_history.py) usa eventi strutturati e deduplica
per ID della riga. I nomi dei modelli sono quelli presenti nei log, senza
verifica esterna del catalogo o dei servizi a cui siano risolti.

## Quanto spesso il 503 interferisce con una richiesta

Un **tentativo** è una chiamata singola. Un **lavoro logico** può includere
molte chiamate, chiavi e modelli; spesso produce soltanto un blocco di dispensa.
Non equivale a una lezione completa.

| Misura | Conteggio | Frequenza osservata |
| --- | ---: | ---: |
| Tentativi con risultato registrato come 503 | 481 / 728 | **66,07%** |
| Primo tentativo concluso con 503 | 86 / 187 | **45,99%** |
| Lavori avviati con almeno un 503 già osservato | 91 / 189 | **48,15%** |
| Lavori chiusi con almeno un 503 | 87 / 183 | 47,54% |
| Lavori chiusi con successo finale del callback | 175 / 183 | 95,63% |
| Nuovo 503 al tentativo successivo nello stesso lavoro, dopo un 503 | 363 / 476 | **76,26%** |
| Successo al tentativo successivo nello stesso lavoro, dopo un 503 | 77 / 476 | 16,18% |

Quindi il 503 compare circa **una volta ogni 2,08 lavori richiesti**, contando
i lavori con almeno un errore: `189 / 91`. Il 66,07% per tentativo sovrappesa
i lavori problematici perché generano molti retry. Il dato del 48,15% include
sei lavori senza riepilogo conclusivo ed è una frequenza minima osservata;
due primi tentativi non hanno risultato e sono esclusi dal denominatore 187.

I lavori chiusi richiedono in media **3,74 tentativi**, mediana 2, p90 6,
massimo 63. Questi dati non consentono di affermare che un cambio di chiave
risolva un 503: la successione può comprendere anche fallback di modello e attese.

Il codice 503 è quello **normalizzato dal client**. La categoria più ampia
`service_unavailable` conta 483 risultati e può comprendere altri codici;
non si sommano le menzioni di errore nei messaggi di rotazione o fallback.
Gli altri esiti sono: 175 successi, 47 timeout, 7 quote esaurite, 9 limiti di
frequenza, 2 errori di rete, 4 sconosciuti e 1 annullamento.
Sono registrati 735 inizi e 728 risultati: il saldo di 7 non prova che ci siano
sette richieste attualmente attive; può comprendere interruzioni e log incompleti.

### Per tipo di lavoro richiesto

| Tipo | Lavori avviati | Con almeno un 503 | Frequenza |
| --- | ---: | ---: | ---: |
| Trascrizione principale | 43 | 0 | 0% |
| Recupero trascrizione | 2 | 2 | 100% — campione minimo |
| Overview | 21 | 11 | 52,38% |
| Generazione sezioni italiane | 26 | 19 | **73,08%** |
| Traduzione, blocchi o riparazioni | 70 | 42 | **60,00%** |
| Q&A | 14 | 8 | 57,14% |
| Informazioni organizzative corso | 13 | 9 | 69,23% |

Per la sola traduzione ci sono 322 risultati 503 su 426 tentativi (**75,59%**).
Il recupero automatico porta spesso a una risposta, ma il successo del blocco
non certifica il salvataggio della traduzione completa: esistono controlli
di integrità e riparazioni successive.

### Modelli presenti nel log

| Modello registrato | Risultati | 503 | Frequenza 503 | Successi |
| --- | ---: | ---: | ---: | ---: |
| gemini-4-hydrogen | 250 | 154 | 61,60% | 72 |
| gemini-3.7-flash | 140 | 122 | 87,14% | 1 |
| gemini-3.5-flash | 81 | 18 | 22,22% | 51 |
| gemini-3.8-flash | 202 | 187 | 92,57% | 1 |
| gemini-3.5-transcribe | 42 | 0 | 0% | 41 |
| gemini-3.5-flash-lite | 13 | 0 | 0% | 9 |

Restringendo alla **stessa funzione traduzione**: hydrogen ha 71/123 503 e
43 successi; 3.5-flash 13/39 e 19 successi; 3.7-flash 56/67 e un successo;
3.8-flash 182/197 e un successo. Nel campione, insistere sui due ultimi
modelli ha prodotto pochissimi completamenti. È un'indicazione da valutare
prima di un eventuale cambiamento di configurazione, non un confronto
controllato: ordine dei fallback, orari, lunghezza, quote e contenuti differiscono.
Nessuna configurazione è stata cambiata da questa analisi.

## Giorni e orari di utilizzo

| Giorno | Tentativi con risultato | 503 | Frequenza |
| --- | ---: | ---: | ---: |
| 20 novembre | 28 | 19 | 67,86% |
| 23 novembre | 195 | 105 | 53,85% |
| 24 novembre | 11 | 3 | 27,27% |
| 25 novembre | 193 | 138 | 71,50% |
| 26 novembre | 121 | 110 | **90,91%** |
| 27 novembre | 42 | 16 | 38,10% |
| 29 novembre | 2 | 0 | 0% — campione minimo |
| 30 novembre, fino al taglio | 136 | 90 | 66,18% |

Per evitare che i retry spostino il peso degli orari, la tabella seguente usa
solo il primo tentativo con risultato associato al primo inizio, per lavoro.
L'ora è quella dell'invio del primo tentativo in Europe/Rome; la fascia dura un'ora.

| Fascia locale | Primi tentativi con esito | 503 | Frequenza |
| --- | ---: | ---: | ---: |
| 08:00–08:59 | 2 | 0 | 0% |
| 09:00–09:59 | 37 | 16 | 43,24% |
| 10:00–10:59 | 1 | 1 | 100% |
| 11:00–11:59 | 51 | 15 | 29,41% |
| 12:00–12:59 | 49 | 25 | 51,02% |
| 14:00–14:59 | 11 | 5 | 45,45% |
| 15:00–15:59 | 7 | 5 | 71,43% |
| 17:00–17:59 | 29 | 19 | 65,52% |

Non emerge un «orario sicuro»: giorni, modelli e scopi sono mescolati, i dati
coprono pochi giorni e mancano molte fasce. Il 76,26% di nuovi 503 dopo un
503 descrive una persistenza osservata nei retry, non una misura dell'intera
durata dei disservizi.

## Tempi effettivi delle lezioni

Durate in minuti e secondi, arrotondate solo in presentazione. Le fasi
includono retry, attese, validazione e attività locali. I campioni qui sotto
sono i **successi con inizio e fine osservati, senza riprese della fase**.

| Fase | n | Media | Mediana | p90 | Minimo–massimo |
| --- | ---: | ---: | ---: | ---: | --- |
| Trascrizione audio | 5 | **8:38** | 9:18 | 11:40 | 2:42–12:38 |
| Dispensa italiana da trascrizione | 7 | **16:10** | 15:03 | 25:59 | 5:02–29:44 |
| Traduzione inglese di dispensa | 7 | **10:47** | 7:53 | 21:19 | 3:52–25:11 |

Non sommare automaticamente queste medie: i campioni non sono identici.
Le traduzioni non completate sono escluse dalla tabella: i tempi dei successi
sono quindi ottimistici rispetto a tutti i lavori richiesti.

La pipeline elabora le lezioni per fasi: una lezione può aspettare che ne
finiscano altre. Per gli stessi episodi completi distinguo la **somma delle
durate delle proprie fasi**, comprensiva dei retry, dal **tempo di calendario**
tra il proprio primo inizio e la propria fine. La somma non è il tempo puro del modello.

| Percorso completo nello stesso run, senza riprese | n | Media somma fasi | Mediana somma fasi | Media calendario | Mediana calendario |
| --- | ---: | ---: | ---: | ---: | ---: |
| Audio → italiano | 5 | **23:33** | 17:40 | **35:09** | 39:57 |
| Trascrizione → italiano + inglese | 5 | **20:10** | 22:56 | **42:39** | 47:49 |
| Audio → italiano + inglese | 3 | **26:39** | 21:32 | **1:08:40** | 1:30:49 |

Per audio → ITA+ENG, la somma delle fasi varia da 20:48 a 37:38 e il
calendario da 21:32 a 1:33:40. Il p90 descrittivo è rispettivamente 34:25 e
1:33:06; con appena tre casi non va usato come garanzia statistica.

### Fallimenti, riprese e attesa reale

La cronologia contiene 8 lezioni distinte con traduzione avviata: 7 hanno
almeno un completamento ENG positivo registrato. I tentativi di fase chiusi
sono 7 successi e 3 fallimenti per ENG, 7 successi per note, 6 successi e
2 fallimenti per trascrizione. Un successo di trascrizione e un fallimento
ENG seguono riprese della stessa fase e sono esclusi dalle medie continue.
Ci sono inoltre cinque segmenti senza fine associata: quattro sostituiti da
un nuovo inizio e uno storico senza fine nel log. Non si tratta di cinque
lavori ancora attivi, e non vengono attribuiti loro tempi di completamento.

Seguendo una dispensa italiana fino al **primo successo ENG successivo anche
in un altro run**, si ottengono 6 coppie osservabili: media calendario
**52:42**, mediana **54:25**, massimo **1:42:56**. Qui entrano anche attese
e recuperi dopo errori; resta esclusa la lezione senza successo ENG registrato.

L'episodio discusso in chat ha una prima traduzione non completata e un
successivo completamento positivo in un altro run. Per questo caso l'attesa
osservata va a **1:42:56** dall'inizio delle note e **1:53:09** dall'inizio
della trascrizione. Il primo timeout di tre minuti non permetteva di stimare
il tempo necessario a finire tutta la dispensa.

## Dove si accumula il tempo

Sommando le durate dei singoli tentativi conclusi, non il tempo di calendario:

| Esito dei tentativi | Tempo cumulato |
| --- | ---: |
| Successi | 2:02:15 |
| Risultati 503 | **1:18:01** |
| Timeout | **2:07:45** |
| Tutti gli esiti | 5:29:28 |

503 e timeout assorbono insieme il **62,45%** del tempo registrato nei
tentativi. Le sole attese anti-raffica abbinate inizio/fine aggiungono
**1:22:28** su 353 intervalli; un inizio di attesa non ha fine associata.
Queste somme non sono un totale di attesa dell'utente: chiamate possono
sovrapporsi e gli intervalli appartengono a lavori diversi. Non attribuisco
automaticamente tutte le attese anti-raffica ai 503.

Il timeout pesa più dei 503 in termini di tempo, pur essendo molto meno
frequente (47 risultati contro 481). È quindi insufficiente guardare solo
la percentuale di 503 per spiegare una lezione lenta.

## Limiti e controlli

- Frequenze empiriche condizionate a quando l'utente lavora e ai fallback già
  adottati, senza campionamento casuale. Non sono probabilità future garantite.
- Retry dello stesso lavoro sono correlati: non uso la formula indipendente
  `1 - (1-p)^n` per prevedere una lezione, né intervalli di confidenza IID.
- Successo del callback, successo della fase e successo della lezione sono
  conteggi separati. Le lezioni senza conclusione positiva restano fuori dalle
  medie dei successi e impediscono di ricavare un tempo garantito per ogni lavoro.
- Riprese dopo riavvio non entrano nei tempi continui. La misura tra run
  comprende deliberatamente i buchi di calendario e non misura solo il calcolo.
- Nessuna normalizzazione per durata audio, numero di parole, corso o qualità
  finale: questi fattori possono spiegare parte delle differenze.
- p90 calcolato per interpolazione lineare al rango `(n-1)*0,9`.
- Tre test sintetici verificano deduplicazione/denominatori/privacy,
  riprese/attese di lotto, fallimento seguito da recupero/esito mancante.
  Controllo indipendente sullo snapshot conferma totali e riconciliazione per
  modello e scopo, senza richieste AI. Nessun test applicativo o release necessario.

Le conclusioni pratiche sono: le attese dipendono molto dai retry; le stime
brevi basate su un solo tentativo sono fragili; il campione permette di
descrivere l'esperienza recente ma non di promettere un orario o un tempo
di completamento. Non è stata modificata la politica di recupero.
