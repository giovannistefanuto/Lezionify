# Ricerca e benchmark

Questa cartella raccoglie le valutazioni sulla trascrizione di lezioni tecniche
e sulle alternative gratuite per le domande contestuali. Le proposte Q&A
sono accompagnate dai primi risultati misurati; la scelta definitiva resta aperta.
Include anche la valutazione della musica durante lo studio, con confronto
Spotify/YouTube/file locali e una sintesi delle evidenze scientifiche.
Comprende la ricerca sulla traduzione offline EN ↔ IT di frasi, con piloti
OPUS/ONNX, modelli Argos e Mozilla/Bergamot eseguiti sul PC dell'utente.
Include la proposta del timer pausa offline sul Balance originale, il report
Deep Research e la possibile indagine con REA; nessuna prova hardware eseguita.

| Documento | Contenuto |
| --- | --- |
| [Affidabilità e tempi AI](affidabilita-tempi-ai-2026-11-30.md) | Analisi offline dei log del 20–30 novembre: 503 per tentativo e lavoro, modelli, fasce orarie, tempi ITA/ENG, retry e limiti; metodo e script riproducibile senza richieste ai provider |
| [Backup AI — ripresa dei test](backup-ai-ripresa-2026-11-30.md) | Ripresa delle varianti e sessioni Groq sospese, pilota sintetico Mistral per italiano e inglese, confronto reasoning e limiti; stato di esecuzione nel report |
| [Backup AI — verifica delle fonti](modelli-backup-verifica-2026-11-30.md) | Disponibilità e quote Groq, ritiro Qwen Cloudflare, Mistral Large 4 e checklist indipendente per Bellman, DLT e C++ |
| [YouTube → MP3: librerie e integrazione](youtube-mp3-librerie-2026-11-25.md) | Confronto documentale tra yt-dlp, wrapper Node, YouTube.js, ytdl-core e pytubefix; conversione MP3, runtime, manutenzione e riuso di FFmpeg in Lezionify; nessun download o integrazione |
| [Pilota Mistral Q&A](mistral-qna-pilota-2026-11-23.md) | Cinque domande reali, baseline Gemini storica, snapshot privati e runner separato; completato il 24 novembre per circa 0.0483 USD, valutazione e limiti documentati |
| [Aggiornamenti automatici da GitHub](aggiornamenti-automatici-github-2026-11-15.md) | Ricerca iniziale Windows Electron/NSIS; implementazione 0.2.0, setup e limiti nella [procedura aggiornata](../publishing/aggiornamenti-windows.md) |
| [Costi dispense inglesi: Gemini e OpenAI](costi-dispense-gemini-openai-2026-11-14.md) | Fotografia dei listini al 14 novembre, misure aggregate su 56 lezioni, chiamate della pipeline, tabelle per traduzione e italiano + inglese, trascrizione separata, ipotesi e limiti del preventivo |
| [Distribuzione agli studenti: Mac, beta e portfolio](distribuzione-studenti-fonti-2026-10-25.md) | Fonti Apple/Gemini/licenze, inventario del codice, piano proposto per prova privata e beta; nessuna build Mac o nuova funzione implementata |
| [Suoni equivalenti — catalogo candidato](suoni-equivalenti-catalogo-2026-10-16.md) | Sei audio con provenienza, licenze, URL e hash; acquisizione e decodifica tecnica per valutazione, catalogo adottato in D-0340, player offline implementato e dissolvenze in D-0370 |
| [Suoni di sottofondo Apple — valutazione](suoni-sottofondo-apple-valutazione-2026-10-16.md) | Funzione e download Apple, grant per Windows non individuato, catalogo incompleto e alternative da concordare; nessun asset scaricato o implementazione |
| [Lara di Translated — valutazione](lara-translated-valutazione-2026-10-16.md) | Lara 3, pesi offline non individuati, quota API distinta dal web, privacy e SDK, claim di latenza vs misure Bergamot; nessuna chiamata o integrazione |
| [Slide nel Q&A — piano](slide-contesto-qna-piano-2026-10-15.md) | Mappa del codice, alternative immagini/testo/PDF, scelte sugli allegati e collaudi prima dell'integrazione |
| [Approfondimenti backlog — ripresa del 15 ottobre](approfondimenti-backlog-2026-10-15.md) | Ricerche Q&A, frasi, musica e watch recuperate; scelte residue, fonti ricontrollate e prompt mirato per il Balance |
| [Timer pausa Amazfit Balance — valutazione e ripresa](timer-pausa-amazfit-balance-valutazione-2026-10-14.md) | Requisiti, dispositivi, limite BLE in background, autonomia dopo ricezione, REA e collaudi ancora da eseguire |
| [Timer pausa Amazfit Balance — Deep Research integrale](timer-pausa-amazfit-balance-deep-research-2026-10-14.md) | Copia invariata del report dell'utente; ricerca documentale, nessuna implementazione o misura hardware |
| [Traduzione via API — valutazione](traduzione-api-valutazione-2026-10-13.md) | Azure F0, Google NMT, MyMemory, Cloudflare e DeepL: quote ufficiali, dati, confronto offline e pilota MyMemory su 24 casi |
| [Traduzione offline di frasi EN ↔ IT](traduzione-frasi-offline-2026-10-13.md) | Vocabolario precedente, fonti ufficiali, tre piloti CPU, 24 casi e 240 traduzioni, qualità, tempi, memoria e integrazione Bergamot successivamente completata in D-0307/D-0308 |
| [Q&A senza Gemini — documento completo di ripresa](qna-non-gemini-ripresa-completa-2026-10-13.md) | Punto di ingresso: obiettivo, conclusioni, limiti, artefatti privati, comandi, quote e prossimi esperimenti |
| [Musica — integrazione e valutazione](musica-integrazione-valutazione-2026-10-13.md) | Spotify Premium come telecomando del client, vincoli aggiornati, YouTube, 54 timestamp verificati e piano del pilota |
| [Musica — concentrazione ed evidenze](musica-concentrazione-evidenze-2026-10-13.md) | Sette studi, qualità e limiti delle prove, differenze fra lettura, memoria, problemi e attenzione |
| [Alternative ASR locali](asr-alternatives-2026.md) | Confronto tra Whisper, Parakeet, Qwen e altri candidati |
| [Benchmark ASR locale e Colab](asr-local-benchmark-2026-09-10.md) | Protocollo, risultati e limiti delle prove riproducibili |
| [Report storico Gemini 3.5 Transcribe](gemini-35-transcribe-report-2026-09-11.md) | Ricerca preesistente con fonti e confronto; dati del provider non ricontrollati per questa pubblicazione |
| [Benchmark Gemini Transcription](gemini-transcription-benchmark-2026-09-11.md) | Confronto sperimentale con la trascrizione Gemini |
| [Q&A gratuito senza Gemini — ricerca completa](qna-alternative-gratuite-non-gemini-2026-10-13.md) | Report fornito dall'utente: servizi, modelli, quote e protocollo di confronto |
| [Q&A gratuito senza Gemini — valutazione](qna-alternative-gratuite-valutazione-2026-10-13.md) | Valutazione iniziale, vincoli e candidati Groq/Cloudflare; da leggere con i risultati successivi |
| [Q&A gratuito senza Gemini — piano di indagine](qna-benchmark-piano-2026-10-13.md) | Accesso, pilota, confronto di velocità/qualità, contesto lungo, quote e criteri di scelta |
| [Q&A senza Gemini — registro di esecuzione](qna-benchmark-esecuzione-2026-10-13.md) | Audit delle informazioni, runner e test offline, accessi e correzioni delle prime prove reali |
| [Q&A senza Gemini — risultati](qna-benchmark-risultati-2026-10-13.md) | Latenze osservate, domande reali, errori di contenuto e limiti delle quote |
| [Q&A senza Gemini — rubrica](qna-benchmark-review-rubrica-2026-10-13.md) | Criteri per distinguere correttezza, formato, affidabilità e marcatori automatici |

Le conclusioni sono contestuali all'hardware e ai campioni descritti. Non vanno lette come benchmark universali. Gli output grezzi e gli audio reali non sono versionati.
