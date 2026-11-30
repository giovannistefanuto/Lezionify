# Verifica documentale dei candidati di backup

Consultazione del 30 novembre 2026, su fonti ufficiali. Nessuna inferenza,
lettura di credenziali o verifica del piano amministrativo degli account.
La presenza nel catalogo non misura disponibilità operativa, qualità o latenza.

## Groq

`openai/gpt-oss-20b` e `openai/gpt-oss-120b` sono entrambi elencati come
modelli Production. Il catalogo dichiara per entrambi contesto 131.072 token
e massimo completamento 65.536 token. Prezzi Developer per milione di token:
20B 0,075 USD input / 0,30 USD output; 120B 0,15 / 0,60 USD.
Questi prezzi non sono il consumo del piano gratuito.
[Catalogo ufficiale](https://console.groq.com/docs/models).

La tabella Free Plan riporta per ciascuno 30 richieste/minuto,
1.000 richieste/giorno, 8.000 token/minuto e 200.000 token/giorno.
I limiti sono dell'organizzazione. Il residuo reale va osservato negli header
e nella pagina Limits dell'account; il lavoro esterno al benchmark può consumarlo.
I vecchi cap locali prudenziali di Lezionify non vanno aumentati automaticamente.
[Limiti ufficiali](https://console.groq.com/docs/rate-limits).

## Cloudflare

`@cf/qwen/qwen3-30b-a3b-fp8` è ritirato dal 20 novembre 2026.
Il comunicato specifica HTTP 410 Gone, codice 5028, dopo quella data.
Non serve ripetere il vecchio benchmark sul medesimo ID.
[Comunicazione ufficiale](https://developers.cloudflare.com/changelog/post/2026-11-05-planned-model-deprecations/),
[scheda del modello](https://developers.cloudflare.com/ai/models/%40cf/qwen/qwen3-30b-a3b-fp8/).

Il comunicato raccomanda, per esigenze di modelli piccoli,
`@cf/google/gemma-4-26b-a4b-it` e `@cf/qwen/qwen3.8-27b`; per frontier,
`@cf/deepseek-ai/deepseek-v4.1-flash-1017` e `@cf/zai-org/glm-5.3`.
Non è una garanzia di equivalenza al vecchio Qwen o di identiche opzioni
reasoning, quote e tariffa: un sostituto richiede configurazione e run distinti.
[Raccomandazioni ufficiali](https://developers.cloudflare.com/changelog/post/2026-11-05-planned-model-deprecations/).

## Mistral

La scheda di Mistral Large 4 riporta GA, identificativo fissato
`mistral-large-4-0`, contesto 1M e supporto Chat Completions.
[Scheda ufficiale](https://docs.mistral.ai/models/mistral-large-4-0).

Il listino Standard corrente indica 0,70 USD/M input,
0,07 USD/M cached input e 2,10 USD/M output, coerenti con i prezzi standard
usati dal pilota storico. La pagina segnala +10% per inference regionale;
non assumere sconti cache o batch per una richiesta standard al vecchio endpoint.
Nessuna gratuità dell'account o fattura è stata verificata.
[Listino ufficiale](https://docs.mistral.ai/inference/pricing).

## Conseguenze per la ripresa

Si possono verificare i runner offline senza nuovi invii. Per prove live
conservare ledger e risultati storici, usare nomi nuovi e cap esistenti,
verificare i limiti osservati dell'account e separare candidati/configurazioni.
Questa verifica documentale non completa le varianti/sessioni Groq residue
né estende al lavoro sulle dispense i risultati del precedente pilota Q&A.

## Checklist indipendente per il pilota sintetico dispense

Riferimento: i tre casi in `tools/backup_notes_benchmark.mjs`. Questa checklist
precede la revisione delle risposte e non ne attesta il superamento.

- **Bellman:** distinguere valutazione di politica fissata e operatore ottimo
  (che ottimizza sulle azioni). Nel caso dato, calcolo diretto:
  `V_B=2/(1-0,5)=4`, `V_A=1+0,5*4=3` e determinante di
  `[[1,-0,5],[0,0,5]]` pari a `0,5`. Per matrice stocastica finita e
  `0 <= gamma < 1`, `I-gamma*P` è invertibile: la norma infinito di P è 1
  e la serie di Neumann converge. Ciò non dà una garanzia uniforme di buon
  condizionamento per ogni gamma/problema: un controesempio stocastico è
  `P=[[1,0],[1,0]]`, per cui il condizionamento in norma infinito di `I-gamma*P` è
  `(1+gamma)/(1-gamma)`, che diverge per gamma tendente a 1.
  Non inventare durate delle transizioni.
  [Valutazione e invertibilità, UCSD](https://cseweb.ucsd.edu/~yuxiangw/classes/RLCourse-2021Spring/Lectures/scribe_MDP1.pdf),
  [distinzione delle equazioni, Harvard](https://hankyang.seas.harvard.edu/OptimalControlReinforcementLearning/mdp.html).

- **DLT:** con due equazioni indipendenti per corrispondenza, quattro
  corrispondenze producono A di dimensione 8x9; la costruzione che conserva
  tutte e tre le equazioni del prodotto vettoriale dà invece 12x9 e non è
  per questo sbagliata. In configurazione non degenere rango 8 e nucleo
  unidimensionale; h è definito a scala non nulla. Escludere h=0, ad esempio
  con norma unitaria. In `A=U*Sigma*V^T`, usare l'ultima **colonna di V**
  (equivalentemente ultima riga di V^T), non di U. Nel caso minimo serve
  la SVD completa che contenga il vettore del nucleo: una SVD ridotta 8x9
  può non restituirlo. Per più corrispondenze rumorose si minimizza `||Ah||`
  sotto il vincolo di norma. Nessun determinante di A rettangolare;
  quattro punti collineari non identificano un'omografia piana unica.
  Per il caso minimo la condizione generale è assenza di tre punti collineari
  nei due insiemi. Non inventare H numerica senza coordinate.
  [Derivazione DLT, IIT Delhi](https://www.cse.iitd.ac.in/~suban/vision/geometry/node24.html),
  [SVD e normalizzazione, tesi UvA §2.3.1](https://staff.science.uva.nl/a.visser/research/ias/alumni/m.sc.theses/theses/MarkusHeukelom.pdf).

- **C++:** dopo `auto b = std::move(a)`, per questo `unique_ptr<int>` la
  postcondizione garantisce `a.get()==nullptr` e b conserva il puntatore
  precedente, quindi `*b==7`; non è soltanto lo stato genericamente valido
  ma non specificato di altri oggetti spostati. La copia è cancellata;
  distruggendo b si invoca il deleter sull'oggetto ancora posseduto.
  Non introdurre condivisione, reference counting o misure prestazionali.
  Per un frammento autonomo portabile includere `<memory>` e `<utility>`.
  [Bozza C++, postcondizioni move](https://eel.is/c++draft/unique.ptr.single.ctor),
  [copia cancellata e distruttore](https://eel.is/c++draft/unique.ptr.single),
  [esempi Microsoft](https://learn.microsoft.com/en-us/cpp/cpp/how-to-create-and-use-unique-ptr-instances).

La verifica di traduzione deve inoltre conservare le stesse affermazioni,
formule, codice e riserve sull'assenza dei dati; un controllo strutturale dei
placeholder non sostituisce questa revisione semantica. Le deduzioni aritmetiche
e i dettagli sulla forma ridotta della SVD sono controlli matematici locali,
distinti dai risultati di qualsiasi modello.

## Formato strutturato e reasoning nella traduzione Mistral

L'API Chat Completions documenta `response_format` sia `json_object` sia
`json_schema`: il primo vincola JSON valido, il secondo anche lo schema.
Con JSON mode occorre richiedere JSON anche nel prompt; la scheda Large 4
elenca Structured Outputs. Queste garanzie di formato non certificano
completezza della traduzione o conservazione dei placeholder.
[API Chat](https://docs.mistral.ai/api/endpoint/chat),
[JSON mode](https://docs.mistral.ai/inference/conversations/structured-output/json-mode).

Per Large 4 sono supportati low/medium/high, con high predefinito; `none`
non è accettato e low continua a usare token di ragionamento. La risposta
ragionata contiene chunk thinking e text distinti. Gli esempi ufficiali
conteggiano entrambi nei completion tokens; `max_tokens` limita la completion.
[Reasoning](https://docs.mistral.ai/inference/conversations/reasoning),
[API Chat](https://docs.mistral.ai/api/endpoint/chat).

Non è stata trovata una garanzia documentale esplicita della precisa risposta
"solo thinking con finish_reason length". Il contratto ammette content nullo
o chunk e motivi di fine `length`/`model_length`; il solo HTTP 200 non prova
una risposta finale completa. Attribuire un precedente errore del parser
all'esaurimento del budget senza usage e metadata sarebbe un'ipotesi.
Conservare usage, modello, finish reason e tipi di chunk prima della
validazione del testo permette la diagnosi senza memorizzare il reasoning.
[Contratto della risposta](https://docs.mistral.ai/api/endpoint/chat).
