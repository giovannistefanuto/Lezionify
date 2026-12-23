# Aggiornamenti Windows

## Windows 0.26.0 — 23 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.26.0)
con [note](../releases/0.26.0.md) e commit dei binari
`09725e5e7ca951eaecba0aa8b5c1651438765980` presente su `origin/main`.
Nuovo grafico a linea **Andamento dello studio** in cima ad *Approfondimenti,
Grafici e Storico* (`StudyTrendChart`, `studyTrendChart.ts`,
`dailyCourseHistory` opzionale), con intervalli 30 gg/2m/3m/6m/Tutto, medie
mobili 1/3/5/10 gg con traccia giornaliera di sfondo, scala Y sul picco, filtro
per corso attivo, click-to-inspect verso *La mia giornata* e preferenze in sola
memoria di sessione (default 30 gg + 3 gg a ogni riavvio).

Preparazione completa `release-20261223-131521`: tutti e cinque i passaggi
verdi, impronta sorgenti
`3316b0add95e3ba795537ffa19548035914ba518b8bee7d3806a2f6072ee44e1`, 1.143 test
unitari in 112 file, 69 Python, 55 Node, inventario, typecheck, lint, periodi
Android, avvisi nativi, retrieval RAG, updater, iPad, suite React/Electron con
riavvio (inclusi nuovi scenari `studyTrendScenarios.browser.tsx` e revisione
visiva indipendente su 7 screenshot), raccolte, Sessione compilata e PDF reali.
Build unica e compressione invariata; backup identico riutilizzato
`local-artifacts/installer-backups/20261223-130154`.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.26.0.exe` | 353407895 | `dde1bcccef90871e1e00daf346e0882cb3195b290f4021c69f15af6d456d2f8e` |
| `Lezionify-Setup-0.26.0.exe.blockmap` | 361988 | `bc2090b74c7b5226ac1f65a18df0f948b53884bc04dc3ae9bcc38f5563c42730` |
| `latest.yml` | 2370 | `26817f7580fdb2b486f6b0e200e1f43e1f0f44b67c94386907b5f839a01f03d4` |

Tre asset `uploaded` verificati tramite API GitHub, release stabile `latest`,
manifesto pubblico anonimo identico (`publicManifestIdentical=true`) e pulizia
automatica completata (`353.651.689` byte rimossi, 7 versioni protette, 0 coppie
saltate, rapporto `local-artifacts/release-20261223-131521/retention.json`).
Aggiornamento locale autorizzato su questo PC dalla 0.25.0 alla 0.26.0 dopo
backup dei 15 JSON del profilo (`local-artifacts/profile-backups/pre-0.26.0-20261223-134342`),
ASAR installato identico (`b8d1fd67850eadd315358dc8a1d1743041d7116784b5044d378229fb9adaf365`),
profilo invariato prima del riavvio (`mismatches=0`), `AuditShell` passato e
applicazione avviata.
Firma effettiva `NotSigned`. Upgrade su Windows temporaneo pulito, UAC,
SmartScreen e screen reader NVDA non collaudati.

## Windows 0.25.0 — 21 dicembre 2026

[Release stabile verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.25.0)
con [note](../releases/0.25.0.md) e commit `3b00256c4840b9c88b2d551c50fc0801e06979ab`.
Preparazione completa `release-20261221-191258`, 1.137 test unitari in 111 file,
scenari Electron di navigazione, Musica, Memo e riavvio, controlli PDF e NSIS.
Setup di 353399102 byte, SHA-256
`feca8faf67be5bb0eded4853e0b699b42755b20c95cb0551da3f8f269685f829`.
Ripresa della stessa bozza dopo interruzione, tre asset verificati e manifesto
pubblico identico. Upgrade da 0.24.0 con backup, confronto del profilo prima
del riavvio, ASAR identico, AuditShell e finestra avviata.
Firma NotSigned. Servizi musicali simulati, nessuna prova con account esterni.
Interazione manuale dopo installazione, Windows temporaneo, UAC e SmartScreen
non collaudati.

## Windows 0.24.0 — 15 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.24.0)
con [note della versione](../releases/0.24.0.md) e commit dei binari
`24ea97b2577395c45855affd8af88fb247eb485d` presente su `origin/main`.
La cronologia è consultabile offline in Impostazioni → Avvisi e App.
Le nuove estrazioni Gemini ricevono il calendario della registrazione.
Nessuna riscrittura retroattiva del riepilogo. Vedi D-0710–D-0713.

Preparazione completa `release-20261215-122458` superata in tutti e cinque i passaggi.
1.134 test unitari in 111 file, integrazioni Electron, prove di copia e incolla
di Memo, riavvio di Sessione, raccolte e PDF. Nei tentativi iniziali gli appunti
di Windows erano occupati. Ripetuto il ciclo completo dopo il ripristino
dell’accesso. Verificati contenuto NSIS, installer, blockmap e manifesto pubblico.
Setup di 353394868 byte con SHA-256
`2832c0968ebab06b0c9415401b168747e92d9074bd654b71537a65c8aa51897c`.
Authenticode NotSigned. Upgrade da 0.23.0 verificato su Windows con backup,
controllo del profilo prima del riavvio, confronto ASAR, AuditShell e avvio.
SmartScreen su installazione pulita e NVDA non collaudati.

## Windows 0.23.0 — 14 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.23.0),
commit dei binari `8099ec1e84d91369e2e319facc20d8a2c857aae4` presente su `origin/main`.
Immagini nei Memo con Ctrl+V, marcatori e miniature locali, copia unica di Memo.txt
e PNG numerati; tempo residuo della lezione in Focus Lock dalla stima esistente.
Decisioni D-0706–D-0708; [note](../releases/0.23.0.md) e
[collaudi e limiti](../quality/memo-immagini-focus-lock-2026-12-14.md).

Preparazione completa `release-20261214-181207`: tutti e cinque i passaggi verdi,
1.132 test unitari in 111 file, inventario, typecheck, lint senza warning,
controlli Java/Android e avvisi nativi, retrieval RAG, Python, benchmark Node,
updater reale e UI, iPad, suite React/Electron con riavvio, raccolte, Sessione
compilata e PDF reali. Corretto prima del gate finale l’isolamento della fixture
clipboard che interferiva con il test CopyGuard nel tentativo precedente.
Build unica riutilizzata per packaging, compressione invariata, 386 file build,
payload NSIS e tre backup verificati; nessun materiale personale nel setup.
Impronta sorgenti `1c2d3b157a074d07b6ef16ff64e6c2aff190ea5a272c92f72d767faba99e2a84`.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.23.0.exe` | 353289935 | `47eef490055323032951ed28bde056cc5b8a09388e3e4315d84bfc855326007b` |
| `Lezionify-Setup-0.23.0.exe.blockmap` | 361754 | `c0401f54c2189b6b1e361336f38a274dedb3ec19c8cee9528418dc29c469ef3b` |
| `latest.yml` | 2662 | `d428c08d3016b1a04c7de723b1ca539666c3dc561a32e7aa97f5271ea9d9c029` |

Tre asset uploaded verificati tramite API GitHub, release stabile latest e
manifesto pubblico anonimo identico (`publicManifestIdentical=true`).
Authenticode `NotSigned`, AuditShell Windows passato. Nessuna installazione
personale. Upgrade su Windows temporaneo, UAC, SmartScreen, hardware reale e
NVDA non collaudati; la compatibilità di ogni chat esterna non è garantita,
mentre l’incolla Chromium nativo di Memo.txt e PNG è stato verificato.

## Windows 0.22.0 — 14 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.22.0),
commit dei binari `5621651c3423e5eebe49425cdb64fd5e68d3f791` presente su `origin/main`.
Offline a viste separate, Ctrl+T e impostazioni nel top layer nativo, riduzione
primaria, Focus in evidenza, obiettivo giornaliero nella dispensa con storico e
correttivo lessicale subordinato al modello di stima esistente (D-0702–D-0705).
[Note](../releases/0.22.0.md) e [collaudi e limiti](../quality/offline-obiettivi-2026-12-14.md).

Preparazione completa `release-20261214-172525`: tutti e cinque i passaggi verdi,
1.131 test unitari in 111 file, inventario, typecheck, lint senza warning,
controlli Java/Android e avvisi nativi, retrieval RAG, Python, benchmark Node,
updater reale e UI, iPad, suite React/Electron con riavvio, raccolte, Sessione
compilata e PDF reali. Build unica riutilizzata per packaging, compressione
invariata; 386 file build e tre backup verificati, payload NSIS e controllo
installer `--app-update` verdi. Impronta sorgenti:
`5181ac8262a3e8e4d2f7278f222a08ee8e40a0cfe7db6660d4138501121bbef0`.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.22.0.exe` | 353284861 | `23320eaa49967f3cf9a30396663651329d439495b517f6df31fb36909b3dbc3f` |
| `Lezionify-Setup-0.22.0.exe.blockmap` | 361668 | `74e0b2cb01c55556f0ea91f8f5d84fef310c5bfde391a39a1aac438342eef76d` |
| `latest.yml` | 3384 | `6921b5cfa583343d6b6264898be4f81f523dfb3f3d157d2336b51229fd24f561` |

Tre asset uploaded verificati tramite API GitHub, release stabile latest e
manifesto pubblico anonimo identico byte per byte (`publicManifestIdentical=true`).
Authenticode `NotSigned`; AuditShell Windows passato. Nessuna installazione
personale o modifica delle fonti. Upgrade su Windows temporaneo, UAC, SmartScreen,
hardware reale e NVDA restano non collaudati.

## Windows 0.20.0 — 10 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.20.0),
commit dei binari `53c0d6e7a249aa05621df14e3a8f025060d7582f` presente su `origin/main`.
Sostituite le 24 frasi di attrito per la copia in Memo (`src/utils/copyGuard.ts`) con
messaggi mirati contro l'interruzione dello studio per smanettare o giochicchiare su
ChatGPT/Antigravity, e introdotta la ri-conferma automatica in `SessionWorkspace.updatePlan`
quando si modifica una data appello sul piano unico già confermato (più avviso diretto
in `Dashboard` per eventuali modifiche in bozza non confermate), D-0697–D-0698.
[Note](../releases/0.20.0.md).

Preparazione completa `release-20261210-164927`: cinque passaggi verdi, impronta dei
sorgenti `2f7c680c77f30ef7e0748161d0d724b1708626bf4b344cabb1af5eb40c529e0a`. 109 file
unitari, inventario, typecheck, lint senza warning, Android, avvisi nativi, retrieval
RAG, Python, Node, updater reale e UI, `test:ipad-export`, suite React/Electron con
riavvio, raccolte, Sessione compilata con riavvio e PDF reali superati. Build unica,
compressione invariata, backup `local-artifacts/installer-backups/20261210-164927`
integro, validazione asset, payload NSIS e `verify_installer.cjs --app-update` superati.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.20.0.exe` | 353352999 | `75d67939929a4877e782c8edb8b46c9701eefa66c2f7ac995ecc3a69835c8bc4` |
| `Lezionify-Setup-0.20.0.exe.blockmap` | 361763 | `d8c3a10d4ce9f43c59dd3ccd95757f6d3fbf1787d5c5e0ddf3a35cb8a3845a28` |
| `latest.yml` | 1843 | `28ef5044e15b16545f8e53c6fd9f5c2c9e963fa7198c07cdd029dd18b3d30e86` |

Tre asset uploaded verificati tramite API GitHub, tag `v0.20.0` ancorato al commit dei
binari, release stabile latest e manifesto pubblico anonimo identico byte per byte. Firma
effettiva `NotSigned`; upgrade su Windows temporaneo, UAC, SmartScreen, hardware reale e
NVDA non collaudati. Nessuna installazione personale automatica; archivio e fonti originali
restano locali.

## Windows 0.19.0 — 10 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.19.0),
commit dei binari `b2ffac9ed1cee77e6d28fdfbbe8ffa1b0dcee7ec` presente su `origin/main`.
Notifica aggiornamenti `AppUpdateHomeBanner` fissata in alto (`position: fixed`,
allineata all'area Home rispetto alla sidebar), timer *Studio Offline* (`ExternalStudyTimer`)
continuo in wall-clock durante sospensione/blocco PC con tetto di sicurezza di 6 ore e
avviso non bloccante di conferma/scarto al risveglio, blocco dello scorrimento della
pagina/scheda sottostante per tutte le schede, dialoghi e drawer sovrapposti (inclusi
gli stack annidati), e cache per giorno in `StudyHistory` con ricalcolo parallelo in
background e push IPC `archive:stats-updated` in `ArchiveService`/`App`/`Dashboard` per
aprire Statistiche senza attesa (D-0695–D-0696). [Note](../releases/0.19.0.md).

Preparazione completa `release-20261210-161944`: cinque passaggi verdi, impronta dei
sorgenti `dff442e7eaaf85f7c5f9d00153dc7efe9ebae3c896a42e9e3922da40f3464014`. 109 file
unitari, inventario, typecheck, lint senza warning, Android, avvisi nativi, retrieval
RAG, Python, Node, updater reale e UI, `test:ipad-export`, suite React/Electron con
riavvio, raccolte, Sessione compilata con riavvio e PDF reali superati. Build unica,
compressione invariata, backup `local-artifacts/installer-backups/20261210-161944`
integro, validazione asset, payload NSIS e `verify_installer.cjs --app-update` superati.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.19.0.exe` | 353352251 | `b5f2568de2b5d8955930d22326a2c9d3f24384b35dea86bad80078f2c319f2ef` |
| `Lezionify-Setup-0.19.0.exe.blockmap` | 361905 | `4bdd00b9f493440bd78e357c71555a82468c31ea9f542a645face5c8d56651fd` |
| `latest.yml` | 2518 | `2d2e78bf2f55882b985b5743cb39143540698a9edb47f5b25b7dfe6eab4f40da` |

Tre asset uploaded verificati tramite API GitHub, tag `v0.19.0` ancorato al commit dei
binari, release stabile latest e manifesto pubblico anonimo identico byte per byte. Firma
effettiva `NotSigned`; upgrade su Windows temporaneo, UAC, SmartScreen, hardware reale,
sospensione fisica di Windows e NVDA non collaudati. Nessuna installazione personale
automatica; archivio e fonti originali restano locali.

## Windows 0.18.0 — 10 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.18.0),
commit dei binari `62e22bc9db0147a94f4c8da9edda472063f8d1dd` presente su `origin/main`.
Risoluzione dei 19 bug dell’orologio *Studio Offline* (`ExternalStudyTimer` ed
`ExternalStudy.tsx`), aggiunta di link YouTube personalizzati con copertina/titolo
oEmbed e download MP3 offline in `YoutubeLibrary`, 24 nuove frasi diversificate con
selezione anti-ripetizione per la copia consapevole in Memo (voce 175) e audit
completo della suite di test con integrazione di `test:ipad-export` nel gate e in CI,
allineamento CI di `test:device-notices` e `test:android-periods` e guardia
`unreferencedBrowserFiles` (voce 174), D-0690–D-0694. [Note](../releases/0.18.0.md).

Preparazione completa `release-20261210-122110`: cinque passaggi verdi, impronta dei
sorgenti `5c6200bbaaa83fbfb31d00b0f74e05c23fe4307d0bf27f5d09b5987cc70a11b7`. 108 file
unitari, inventario (38 file `.browser.tsx`, zero soppressi o orfani), typecheck,
lint senza warning, Android, avvisi nativi, retrieval RAG, Python, Node, updater reale
e UI, `test:ipad-export`, suite React/Electron con riavvio, raccolte, Sessione compilata
con riavvio e PDF reali superati. Build unica, compressione invariata, backup
`local-artifacts/installer-backups/20261210-122110` integro, validazione asset,
payload NSIS e `verify_installer.cjs --app-update` superati.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.18.0.exe` | 353350453 | `4bbc291651897b7540d72da629a33366bcc5c1be85d5195b650e784e550fb4eb` |
| `Lezionify-Setup-0.18.0.exe.blockmap` | 361755 | `ab85695ac008870deef65e043e51ced1a84b1b82392be35fca0bebc59748115a` |
| `latest.yml` | 2681 | `31e69b243d40b6effef2fe5dccd212be5d88091bf880eb2bd5e2d99b8dfc22d5` |

Tre asset uploaded verificati tramite API GitHub (dopo ripresa pulita con `resume`),
tag `v0.18.0` ancorato al commit dei binari, release stabile latest e manifesto
pubblico anonimo identico byte per byte. Firma effettiva `NotSigned`; upgrade su
Windows temporaneo, UAC, SmartScreen, hardware reale e NVDA non collaudati. Nessuna
installazione personale automatica; archivio e fonti originali restano locali.

## Windows 0.17.0 — 9 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.17.0),
commit dei binari `e18be612d9a0f4150a40dcf7589348f071ceb9d9` presente su `origin/main`.
Riorganizzazione della card «Elaborazione archivio» (rimosse duplicazioni e avvisi incoerenti),
semplificazione di «Riprendi lo studio» al solo pulsante `Ritorna in focus`, avanzamento in tempo
reale per l’esportazione PDF (`archive:pdf-export-progress` + barra animata), controllo silenzioso
degli aggiornamenti GitHub ogni minuto con banner compatto solo sulla Home (`Leggi di più`, `Scarica`,
`Sto scaricando`, `Installa ora`, `Dopo` con silenziamento giornaliero) e Sidebar attività 2×2
ridisegnata (D-0687–D-0689). [Note](../releases/0.17.0.md).

Preparazione completa `release-20261209-180344`: cinque passaggi verdi, impronta dei sorgenti
`070a89bd66ee584b9777f296bb3b67cd3593e83275c72403ce2551d72f4e2da9`. 107 file unitari,
inventario, typecheck, lint senza warning, Android, avvisi nativi, retrieval RAG, Python,
Node, updater reale e UI, suite React/Electron con riavvio, raccolte, Sessione compilata con
riavvio e PDF reali superati. Build unica, compressione invariata, backup
`local-artifacts/installer-backups/20261209-180344` integro, validazione asset, payload NSIS
e `verify_installer.cjs --app-update` superati.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.17.0.exe` | 353345401 | `f4dbac6e98fb38fbbe5d225fac62174cd260e42b580930c75f4259dec07619a6` |
| `Lezionify-Setup-0.17.0.exe.blockmap` | 361675 | `962ddee36988d6f14da4b01baac10d4c3fb5f9f034610576d881344df12ae671` |
| `latest.yml` | 2627 | `75aaea09bca46d7d50dca08059c085b39bb6ed0cea319843908f02aaf40be576` |

Tre asset uploaded verificati tramite API GitHub, tag `v0.17.0` ancorato al commit dei binari,
release stabile latest e manifesto pubblico anonimo identico byte per byte. Firma effettiva
`NotSigned`; upgrade su Windows temporaneo, UAC, SmartScreen, hardware reale e NVDA non
collaudati. Nessuna installazione personale automatica; archivio e fonti originali restano locali.

## Windows 0.16.0 — 9 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.16.0),
commit dei binari `7f9ad626e4b0540ee6f79e5944a16161224553cc` presente su `origin/main`.
Attuate C01–C13 dell’audit prodotto e le tre aggiunte richieste: ordine Studio
USB/Ripasso/Pausa/Tablet-libro, barre continue degli impegni nel calendario e
giorni utili dopo l’appello precedente. [Note](../releases/0.16.0.md),
[attuazione e prove](../quality/audit-prodotto-2026-12-09.md), D-0679–D-0685.

Preparazione completa `release-20261209-151315`: 1.095 unitari in 105 file,
inventario, typecheck, lint senza warning, Android, avvisi nativi, retrieval RAG,
Python, Node, updater, suite React/Electron con riavvio, raccolte, Sessione
compilata con riavvio e PDF reali superati. Build unica, compressione invariata,
backup `local-artifacts/installer-backups/20261209-151315` integro, validazione
asset e payload NSIS superati. Il report originale conserva `complete: false`
per due vecchie etichette nel verificatore: corretto solo quel controllo,
`verify_installer.cjs --app-update` passa sul medesimo setup (386 file identici
alla build). Esito supplementare in `final-verification.json`, D-0684;
nessuna ricostruzione dei binari. Identità Windows AuditShell superata.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.16.0.exe` | 353342766 | `4a6e3c3adf814ffcba712ae6f295c9fab99d78c631392c5c24a2975cbf168322` |
| `Lezionify-Setup-0.16.0.exe.blockmap` | 361795 | `7a6143590c57435f549584b77c60470c7dda8cbc97274d4ef2f539c707c0dfb0` |
| `latest.yml` | 3661 | `ea6105a030c84d566d4140888a052406e90132ca66b8b052bd2c8a785cc569e9` |

Tre asset uploaded verificati tramite API GitHub, tag ancorato al commit dei
binari, release stabile latest e manifesto pubblico anonimo identico byte per
byte. Firma effettiva `NotSigned`; upgrade su Windows temporaneo, UAC,
SmartScreen, hardware reale e NVDA non collaudati. Nessuna installazione
personale automatica; archivio e fonti originali restano locali. H01–H02 restano
ipotesi da validare e non sono incluse.

## Windows 0.15.0 — 8 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.15.0),
commit dei binari `a3af57ab296f6afa2933aa130ede2d46a1126b72` presente su `origin/main`.
Completate le restanti cinque priorità UI/UX dell’8 dicembre (pipeline archivio
action-first con esiti disambiguati e recuperi diretti; materiali del corso con
`Aggiungi materiale` + `Scatola esami`, `Materiali da controllare` condizionale
e sezione avanzata collassabile; Impostazioni suddivise in `AI e Chiavi`,
`Studio`, `Dispositivi e sync`, `Avvisi e App` con indicatori di salvataggio;
Statistiche con gerarchia decisionale e distinzione Focus vs dichiarato
tablet/manuale; footer d’azione stabile nei moduli lunghi `VideoImportModal`,
`AudioImportModal`, `PdfExportDialog` e `CourseManagementModal`).
[Note](../releases/0.15.0.md),
[priorità UI/UX](../quality/priorita-ux-ui-2026-12-08.md), D-0676, D-0678.

Preparazione completa `release-20261208-171441`: cinque passaggi verdi,
impronta dei sorgenti invariata
`e7ea2e48a9a0f7de6f239888cc5d99b7d946f4c09f05bb31f21963d4e68770fe`.
1.084 unitari in 104 file, inventario, typecheck, lint senza warning, Android,
avvisi nativi, retrieval RAG, Python, Node, updater, suite Electron `test:hooks`
con riavvio, raccolte, Sessione compilata con riavvio e PDF reali superati.
Build unica e compressione invariata; backup
`local-artifacts/installer-backups/20261208-171441`, payload NSIS e
`verify_installer.cjs --app-update` verificati.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.15.0.exe` | 353342661 | `ab3dfb5d048c2f8ed162641253b9c1692932ba5608e0a3d69d37dfe538e1a03c` |
| `Lezionify-Setup-0.15.0.exe.blockmap` | 361879 | `adcf1d4714281ee06fcb6642b3bcd5acfb6ab7c06478edf2a0663b0204615541` |
| `latest.yml` | 3215 | `3fc4486fc7cda1fa88f86c74b02b8ad098656d847203c61afd6bddfe3dc49372` |

Tre asset uploaded verificati tramite API GitHub, tag `v0.15.0` ancorato al
commit dei binari (`a3af57ab296f6afa2933aa130ede2d46a1126b72`, con `--source-commit`
dopo il salvataggio della sola voce backlog D-0677) e manifesto pubblico anonimo
identico byte per byte. Firma effettiva `NotSigned`; upgrade su Windows
temporaneo, UAC e SmartScreen non collaudati. Nessuna installazione personale
automatica; audio, trascrizioni e note restano nella libreria locale.

## Windows 0.14.0 — 8 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.14.0),
commit dei binari `439846745e53029588a38924901b106c135207ac` presente su `origin/main`.
Implementate le prime cinque priorità UI/UX dell’8 dicembre (Sessione semplificata
con `+ Aggiungi esame`, selezione automatica, `Salva e conferma` e «Non sostenere
in questa sessione»; «Riprendi lo studio» in Home con persistenza locale LRU;
distinzione visiva tra materiale pronto e stato di studio in elenco; barre Focus
alleggerite con menu `Altro ▾` e tre zoom etichettati `Slide`, `Dispensa`,
`Zoom Q&A`; navigazione per attività con `Tablet / libro`, `Ripasso` e
`Consulta il corso`) insieme a chiusura tablet salva/elimina e `Ctrl+M` nei
dialoghi secondari. [Note](../releases/0.14.0.md),
[priorità UI/UX](../quality/priorita-ux-ui-2026-12-08.md), D-0671, D-0674–D-0675.

Preparazione completa `release-20261208-162612`: cinque passaggi verdi,
impronta dei sorgenti invariata
`77a9efd817a459f472ba23801939c4464e2e4eea775606a730871d0cd3c43ba9`.
1.083 unitari in 104 file, inventario, typecheck, lint senza warning, Android,
avvisi nativi, retrieval RAG, Python, Node, updater, suite Electron `test:hooks`
con riavvio, raccolte, Sessione compilata con riavvio e PDF reali superati.
Build unica e compressione invariata; backup
`local-artifacts/installer-backups/20261208-162612`, payload NSIS e
`verify_installer.cjs --app-update` verificati.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.14.0.exe` | 353280913 | `f4eb8ced72b0dc987e6c1a9d08e5a5da664255d51ed620f4468d77ccfc83386e` |
| `Lezionify-Setup-0.14.0.exe.blockmap` | 361802 | `e6ed0c8e130bda84ec9b1764f724eb1381c6db8c5bf36980dd0691fbc5c81d78` |
| `latest.yml` | 3746 | `89be7c3923bb6bc4c744c59a493a77af0d75b8640537e7823ca34616cee0176` |

Tre asset uploaded verificati tramite API GitHub, tag `v0.14.0` sul commit dei
binari e manifesto pubblico anonimo identico byte per byte. Firma effettiva
`NotSigned`; upgrade su Windows temporaneo, UAC e SmartScreen non collaudati.
Nessuna installazione personale automatica; audio, trascrizioni e note restano
nella libreria locale.

## Windows 0.13.0 — 6 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.13.0),
commit dei binari `c4deb558d44dbb739b15e1221725934f47dcf5d3` presente su `origin/main`.
Appunti Sessione essenziali sotto il calendario, Ctrl+M anche dal dialogo nativo,
titoli RAG dalle domande, giorni senza studio con conteggio utile, timer per
studio su tablet/libro e riparazione Gemini delle formule non valide, manuale
e opzionale dopo ENG. [Note](../releases/0.13.0.md),
[collaudi e limiti](../quality/sessione-focus-formule-2026-12-06.md), D-0665–D-0670.

Preparazione completa `release-20261206-180405`: cinque passaggi verdi,
impronta dei sorgenti invariata
`ee8625812a58382ae6c4f00f3b828506ee07b53fbbc47e63c7f63702a40dd590`.
1.071 unitari in 101 file, 52 Python, 55 Node, inventario, typecheck, lint senza
warning, Android, avvisi nativi, retrieval RAG, updater, suite Electron con
riavvio, raccolte, Sessione compilata con riavvio e PDF reali superati.
Il primo gate aveva rilevato una lettura anticipata nel test raccolte:
ritardo controllato riprodotto anche su 0.12.2, corretto aspettando condizioni
osservabili e conservando tutte le asserzioni; nessuna modifica applicativa alle raccolte.

Build unica e compressione invariata; 386 file build, nove componenti NSIS,
tre backup, identità Windows e assenza di artefatti personali verificati.
ASAR `25bc1255381f1ae38fdaa23e08811c46ce02d866adba8bfc0f9fdc2c25f48418`:
RAG con fixture locale, rifiuto del modello corrotto e download pubblico
esplicito tutti verdi su questo pacchetto; verifica installer `--app-update --rag` passata.
AuditShell passato nel profilo Windows reale.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.13.0.exe` | 353280175 | `3ac395226364b10a5eda64afc055b1385e436e629dfabc50824408b6894e4155` |
| `Lezionify-Setup-0.13.0.exe.blockmap` | 361626 | `b05e38b08882a8ac83df687af6724a6105e85e2c188b6dcf73978459c046e1cd` |
| `latest.yml` | 4075 | `e70d8c7333a396975b2f914f55f7d5b76511876fe7f0c1c454c2e11fed33f649` |

Tre asset uploaded verificati tramite API GitHub, tag sul commit dei binari e
manifesto pubblico anonimo identico byte per byte. Firma effettiva `NotSigned`;
upgrade su Windows temporaneo, UAC e SmartScreen non collaudati. Nessuna
installazione personale; audio, trascrizioni e note restano nella libreria locale.
Le correzioni AI usano quota solo con azione manuale o preferenza esplicita;
i collaudi della qualità delle risposte Gemini restano simulati, come dichiarato nelle note.

## Windows 0.12.2 — 4 dicembre 2026

[Release pubblica stabile e verificata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.12.2),
sul commit della build `c962be7620bf2744bc2c6cb5f22f2e0d076f9c8c` presente su `origin/main`.
Recupero note esame e sezioni ENG, scala storica dei grafici, avviso internet,
menu esclusivo e appunti Sessione indipendenti. Risolti i blocchi di collaudo:
radio Bluetooth con handle espliciti, uscita audio di prova nel solo runner,
fallback screenshot nativo dopo otto secondi. [Note](../releases/0.12.2.md),
[rapporto](../quality/recupero-sessione-2026-12-04.md), D-0657–D-0664.

Preparazione completa `release-20261204-171425`: cinque passaggi verdi,
impronta dei sorgenti invariata
`92b02f345f618382a1fe515fe0e74b2f6c6e63540ffcc5a36205a6bfc0765593`.
100 file e 1.053 test unitari, 52 Python, 55 Node, periodi Android, query
Bluetooth nativa, RAG, updater, suite React con riavvio, raccolte, Sessione
compilata con riavvio e PDF reali passati. Una sola build, compressione
invariata; 386 file build, nove componenti NSIS, tre backup verificati,
`runtimeVerified`, `featuresVerified` e `noPrivateArtifacts` verdi.
AuditShell passato: Start risolve Lezionify con l'identita corretta.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.12.2.exe` | 353284760 | `a0cf592c0cad7e419076f9a6282d55eabea23575a439ddc02f80afecdaab1c79` |
| `Lezionify-Setup-0.12.2.exe.blockmap` | 360642 | `05bcd4634f259a183f3e8fa42882c6beef479604b4d294263c9c234ed2083fc0` |
| `latest.yml` | 4068 | `042140da331b7caf3f4aaed4c4118afec847e3f92c03efdd70a8424269fefe0d` |

Tre asset uploaded verificati tramite API GitHub; manifesto pubblico anonimo
identico byte per byte al locale. Firma effettiva `NotSigned`. Upgrade su
Windows temporaneo, UAC e SmartScreen non collaudati; nessuna installazione
personale. I test audio usano il clock nativo con uscita di prova Chromium,
senza certificare la resa acustica del dispositivo personale.


## Windows 0.11.0 — 1° dicembre 2026

Importazione audio multiformato con conservazione dell'originale, evidenziatore
immediato sul testo selezionato, annullamento Q&A con ripristino bozza,
adattamento EWMA limitato della stima di studio, prompt Mermaid LaTeX,
sincronizzazione opt-in stato elaborazione verso il nuovo widget Android
(`0.3.0`, preparato solo localmente), coda import video esplicita e telemetria
traduzioni: [note](../releases/0.11.0.md), [note Android 0.3.0](../releases/android-0.3.0.md),
D-0649–D-0650.
Preparazione locale completa `release-20261201-195414`, cinque passaggi verdi
con impronta dei sorgenti invariata (`99baf281eea4268e6236dd401a803b6350d8dbebd79fc49cfe2984401c84a931`).
97 file unitari (1.034 test), 52 Python, 55 Node, Java, Bluetooth, RAG, updater,
Electron con riavvio (inclusi scenari del 1° dicembre), raccolte, Sessione
compilata (corretto il controllo del 1° del mese) e PDF reali passati.
385 file build, nove componenti NSIS, tre backup, `runtimeVerified`,
`featuresVerified`, `noPrivateArtifacts` e `AuditShell` passati.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.11.0.exe` | 353281618 | `230c1ac7ba4c8269db51dd069799e2ed5c6da8268f6f566af71dbf76d14e0c8c` |
| `Lezionify-Setup-0.11.0.exe.blockmap` | 362764 | `15a2db8c0339ec3a85d43f2bae658de74dba51e35eb9a6c81bb3c10980c8b36b` |
| `latest.yml` | 4289 | `17a1b137bb556fb64801d0860e71b5b99b9ed5f1e763badfd993a5a2fe55b29b` |

Firma effettiva `NotSigned`. Upgrade su Windows temporaneo, UAC e SmartScreen
non collaudati; nessuna installazione personale sul PC o sul telefono.
APK Android `0.3.0` (`versionCode` 5) compilato e verificato in emulatore API 36.1
con i tre widget (Statistiche, Memo, Elaborazione): `58.797` byte, SHA256
`6841376da2de626077215e5a2eb20d4aa389f9f0f2d91f53b7b1a6ddd822e198`, salvato
solo localmente in `local-artifacts/android-install-ready/0.3.0/Lezionify-Android-0.3.0.apk`.

D-0650: [v0.11.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.11.0)
pubblica, stabile latest e verificata. Tag sul commit dei binari
`2c26644e08202bd08817b8df2bf3a989051575a4`, presente su `origin/main`.
Tre asset uploaded con dimensioni e digest API identici ai locali; manifesto
pubblico anonimo identico byte per byte. Aggiornamento disponibile agli utenti.

## Windows 0.10.0 — 30 novembre 2026

Esportazione diretta e filtrabile, coda YouTube, musica persistente, archivio
immediato, formule Mermaid e richieste Q&A riproducibili: [note](../releases/0.10.0.md),
[collaudi](../quality/esportazione-musica-qna-2026-11-30.md), D-0635–D-0640.
Preparazione locale completa `release-20261130-121645`, cinque passaggi verdi
con impronta dei sorgenti invariata. 1.016 unitari in tutti i 95 file correnti,
49 Python, 52 Node e controlli desktop/build/PDF passati. Discovery corretto
per escludere i soli checkout storici negli artefatti (D-0639).
385 file build, nove componenti NSIS, tre backup e assenza dati personali
verificati. Build unica e compressione invariata; AuditShell passato.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.10.0.exe` | 353318593 | `065a788b0af4a520b9aecc9b7026c2ef45367d9486da5eed28eac23a4c8d8b15` |
| `Lezionify-Setup-0.10.0.exe.blockmap` | 363368 | `65b622b9ed8642f8f8d46da2c81425d12a4985760c096473d4c00db718974464` |
| `latest.yml` | 3596 | `3ab3356f925670a5811c9724766fc5f763e35251b4829729a7bc7b405bfd221b` |

Firma effettiva NotSigned. Upgrade su Windows temporaneo, UAC e SmartScreen
non collaudati; nessuna installazione personale.

D-0642: [v0.10.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.10.0)
pubblica, stabile latest e verificata. Tag sul commit della build
`cb787e06146b127f9f5224f6ac2bda183e3a91fc`, con
[CI Windows verde](https://github.com/giovannistefanuto/Lezionify/actions/runs/46409549327).
Tre asset uploaded con dimensioni e digest API identici ai locali; manifesto
pubblico anonimo identico byte per byte. Aggiornamento disponibile agli utenti.
La decisione documentale `e5fb628` successiva al packaging non modifica app o
note; pubblicazione completata con source-commit originale verificato dall'helper.
Nessun PDF personale aggiunto al commit o al pacchetto.


## Release 0.8.0 — 25 novembre 2026

YouTube locale, ritmo consigliato corretto, tempo di studio nelle informazioni
e invio facoltativo Memo al companion Android: [note](../releases/0.8.0.md),
[collaudi](../quality/youtube-locale-2026-11-25.md), D-0619–D-0620.
Gate completo verde: 1.989 unitari nel discovery completo (1.006 attuali più
983 del vecchio worktree conservato), 49 Python, 41 Node e tutti gli scenari
desktop. Build unica riusata per NSIS; 385 file build, nove componenti embedded,
sette file YouTube estratti dal payload e tre backup verificati. AuditShell e
identità EXE passati; nessun materiale personale nel pacchetto.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.8.0.exe` | 353312770 | `89177cc6f79b32620601dd1e63993cf7d2b28e79a7b3b276a71e816c14b181f4` |
| `Lezionify-Setup-0.8.0.exe.blockmap` | 361904 | `7a254ea8522ff95629eeb95f98496d6606ab6325041249e9e88cde2ced72240d` |
| `latest.yml` | 3168 | `0a9b96216aa3aaf6107d14c9c8152a7ebbc5fafad695fe0b049a323c2d409eee` |

Rapporto locale `local-artifacts/release-20261125-145239/report.json` completo.
Firma effettiva `NotSigned`; installer personale non avviato. Upgrade Windows
temporaneo, UAC e SmartScreen non collaudati. Android 0.2.0 è un pacchetto separato,
con firma e upgrade in emulatore già verificati; telefono personale non installato.

D-0621: [Windows v0.8.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.8.0)
e [Android 0.2.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/android-v0.2.0)
pubblicati sul commit `c7e4c1326872ef688ad4d04e8687d1b6b8e8142f`, presente su main.
Tag pubblici sullo stesso SHA; tre asset Windows uploaded con dimensioni e digest
coincidenti, manifesto pubblico anonimo identico byte per byte. Android pubblicato
con `make_latest=false`; Windows resta la release stabile latest dell’updater.
APK pubblico scaricato e verificato: 50.447 byte, SHA256
`2264377db64ab4efce3cb194048429e57d3bf658d5b2d00a7aad535d0733a573`.
Nessuna ricostruzione o sostituzione dei binari dopo i collaudi.

Implementazione introdotta in 0.2.0, decisione D-0528. Ricerca e alternative:
[valutazione del 15 novembre](../research/aggiornamenti-automatici-github-2026-11-15.md).

## Comportamento dell'app

La versione installata Windows NSIS controlla le Release pubbliche di
`giovannistefanuto/Lezionify` una volta per processo, 1,5 secondi dopo la prima
sottoscrizione dell'interfaccia. La verifica non blocca l'apertura. Nessun token
GitHub, contenuto delle lezioni o chiamata AI è coinvolto. GitHub riceve i normali
metadati delle richieste HTTPS, incluso l'indirizzo IP.

Viene proposta solo una versione stabile maggiore. Download e installazione
sono separati: **Aggiorna · scarica**, poi **Riavvia e aggiorna**. Non si installa
alla normale chiusura. Più tardi nasconde l'avviso per quella sessione;
la sezione Generali delle impostazioni permette di riaprirlo. Gli errori di
rete restano nel pannello senza bloccare l'uso offline.

Le note sono Markdown con HTML, immagini e collegamenti remoti esclusi dal
rendering. Vengono mostrate le note incluse nei metadati della versione; se il
provider restituisce un changelog cumulativo viene conservato. Il collegamento
Tutti i rilasci consente di leggere le versioni intermedie quando i metadati
contengono soltanto le novità dell'ultima. Dopo un aggiornamento le note vengono
mostrate una volta, tramite una ricevuta locale fuori dall'archivio delle lezioni.

Dalla 0.5.0 il comando **Aggiorna ora**, dopo il download verificato, salva
le modifiche aperte e le bozze ripristinabili senza richiedere chiusure manuali.
Memo, storico, Sala e Q&A partecipano alla preparazione; le risposte parziali
sono conservate con indicazione dell'interruzione. Gli editor conservano i dati
salvati o bozze locali riapribili. Un salvataggio fallito blocca il riavvio.
Poi il main congela nuovi IPC, interrompe le richieste AI, svuota la pipeline
e attende servizi e IPC già accettati. Pubblicazioni già in corso terminano
prima del riavvio. Storage Electron e log vengono scaricati su disco prima
che NSIS sia invocato. Errori riabilitano l'app; i lavori cancellati richiedono
un nuovo avvio esplicito. Il controllo e gli avvisi iniziali restano invariati.
Un lock di singola istanza evita due applicazioni installate aperte insieme.
Non si cambia il formato delle fonti né il percorso del profilo.

Le build di sviluppo, il controllo CLI RAG e la portable non avviano controlli
automatici NSIS. La portable conserva l'accesso alla pagina dei rilasci.
La prima installazione di 0.2.0 resta manuale: le copie 0.1.0 non contengono
il codice per cercare aggiornamenti.

## Correzione Windows 0.3.2, 19 novembre

Gate completo passato: 957 unitari, 49 Python, 41 Node, updater, regressioni
React/Electron con riavvio, raccolte, Sessione e PDF reali. Verificati 385 file,
nove componenti NSIS, tre backup e assenza di dati personali. Metadati e icona
EXE corretti, icona ASAR confrontata con la sorgente e caricata in una finestra
Windows nascosta. Recuperata la ricerca Start e verificato l'isolamento dello
sviluppo con una notifica reale. [Rapporto completo](../quality/identita-windows-2026-11-19.md).

Setup SHA256 `39d3e41cbb89af8abe64c35b786435e29bd28a9639c2423428e0ae9c29596f19`;
300542486 byte, NotSigned. Nessuna installazione sul profilo personale e nessuna
prova di upgrade su Windows temporaneo, UAC o SmartScreen.
[Release 0.3.2](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.3.2)
pubblicata e verificata sul commit dei binari
`bb07f7ebfef750826aa0815ca0ad0fcfa1c6f08c`: tre asset con dimensioni e digest
corrispondenti, tag sul commit atteso e manifesto pubblico identico byte per byte.
Aggiornamento disponibile, installazione personale non eseguita.

## Convenzione di versionamento

Convenzione ufficiale per l'app desktop, approvata il 24 novembre 2026
(D-0611). Il formato è `MAJOR.MINOR.PATCH`: il numero viene scelto manualmente
prima della preparazione della release, secondo il contenuto effettivo delle
modifiche. Gli strumenti automatizzano preparazione e controlli, ma non decidono
quale componente incrementare.

| Passaggio | Criterio |
| --- | --- |
| `0.7.0 → 0.7.1` | Correzioni di bug o testi, piccoli ritocchi grafici e miglioramenti delle funzioni esistenti senza modifiche importanti ai flussi. |
| `0.7.0 → 0.8.0` | Nuove funzionalità o modifiche importanti ai flussi dell'app. |
| `0.x.x → 1.0.0` | Decisione esplicita di prodotto: le funzioni principali sono considerate stabili e affidabili. Registrare la valutazione in `DECISIONI.md`; il numero di modifiche o di release precedenti non determina questo passaggio. |
| `1.0.0 → 1.0.1` | Correzioni e piccoli miglioramenti compatibili. |
| `1.0.0 → 1.1.0` | Nuove funzionalità o modifiche importanti compatibili. |
| `1.x.x → 2.0.0` | Cambiamenti incompatibili con i comportamenti o i contratti supportati; descrivere adattamenti e migrazioni nelle note. Lo stesso criterio vale per i successivi incrementi MAJOR. |

Per una release con modifiche di categorie diverse, scegliere l'incremento
richiesto dalla modifica di maggiore impatto. Incrementando MINOR si azzera
PATCH; incrementando MAJOR si azzerano MINOR e PATCH. Per esempio, una nuova
funzione insieme a correzioni porta da `0.7.3` a `0.8.0`.

La `0.7.0` resta la release già pubblicata: questa convenzione non rinumera
release esistenti. Un aggiornamento della sola documentazione, senza nuovi
binari distribuiti, non richiede un incremento della versione dell'app.
Ogni nuovo binario distribuito richiede comunque una versione maggiore
dell'ultima pubblicata, anche se la modifica è piccola.

## Preparare ogni nuova versione

La verifica dell'identita Windows fa parte del packaging: metadati e icona EXE,
icona BrowserWindow presente nell'ASAR e identita distinta fra sviluppo e NSIS.
Sul PC installato controllare anche Start dopo i test. Diagnosi e recupero del
caso "Electron" sono nella [skill](../../skills/lezionify-release/references/identita-windows.md).

La skill [lezionify-release](../../skills/lezionify-release/SKILL.md) guida
l'esecuzione completa, incluse ripresa degli upload e verifica pubblica.
La [diagnosi della 0.2.2](../../skills/lezionify-release/references/incidenti-0.2.2.md)
distingue errori operativi, limiti dell'ambiente e cause ancora non dimostrate.

1. Scegliere la prossima versione secondo la [convenzione di versionamento](#convenzione-di-versionamento)
   e incrementarla, ad esempio `npm version 0.7.1 --no-git-tag-version`.
2. Creare `docs/releases/<versione>.md` con sezioni Novità, Dati e riavvio, Limiti noti.
   Specificare eventuali cambiamenti ai dati. Aggiornare `releaseInfo.releaseNotesFile`
   in `electron-builder.yml` al nuovo file.
3. Scegliere il profilo e avviare `npm run release:local` come descritto sotto.
   Il comando automatizza backup, collaudi, build, packaging e verifiche.
4. In esecuzione manuale, dopo `npm run check` riusare la build con
   `npm exec -- electron-builder --win --publish never`, poi
   `npm run release:validate -- --artifacts`. Installer, blockmap e `latest.yml`
   devono provenire dalla stessa build. Non ricaricare binari differenti con
   una versione già distribuita.
5. Nel workflow **Prepare Windows release**, avviato manualmente su GitHub,
   il gate e la costruzione precedono la creazione di una Release **in bozza**.
   Lo stesso file Markdown diventa il testo della Release. La bozza non viene
   pubblicata automaticamente: verificare prima il pacchetto e completare il
   collaudo su installazione temporanea Windows, quindi pubblicarla da GitHub.

La rigenerazione locale dell'installer generale resta soggetta al commit/push
automatico di AGENTS.md; i binari ignorati vanno invece negli asset della Release.
Il workflow non sovrascrive Release esistenti. Il suo token GitHub rimane in CI,
non nell'app. La destinazione è pubblica, verificata il 16 novembre tramite
il connettore GitHub: se il repository diventa
privato, predisporre un feed pubblico separato o progettare autenticazione utente,
senza incorporare un PAT condiviso.

## Conservazione automatica degli installer Windows

Il flusso locale protegge i dati del profilo e conserva una copia locale
di ogni build distinta. Non occorre lanciare una pulizia manuale.

1. `npm run release:local` verifica il manifesto corrente e i tre file del
   backup precedente. Riusa la cartella se i tre SHA-256 coincidono. In tal
   caso il risultato della verifica del nuovo installer rimane nel log del
   tentativo, senza sovrascrivere il vecchio `verification.json`. Prima del
   packaging ricontrolla i file e si ferma se esistono già i binari di
   destinazione. Non sostituire una build omonima senza averla identificata.
2. Dopo pubblicazione eseguire il consueto `github_release.py verify` della
   skill. Solo dopo la conferma di release pubblica, tag, digest e manifesto
   parte la pulizia del PC. Servono un ultimo rapporto completo di
   preparazione con versione e hash del setup corrispondenti, checkout
   principale pulito su main e HEAD coincidente con il commit dei binari.
   Il controllo va quindi eseguito prima del commit documentale finale.
   Il workflow che produce soltanto una bozza su GitHub non interviene sul PC.
3. Il rapporto `local-artifacts/release-<data-ora>/retention.json` registra
   byte rimossi, copie mantenute, versioni protette e operazioni saltate.
   Il giornale `retention-*.jsonl` conserva il dettaglio in caso di interruzione.
   Se lo stato della pulizia indica un problema, controllare il rapporto e
   la copia mantenuta. La pubblicazione già confermata rimane valida.
   Una seconda verifica dopo un rapporto concluso non ripete la pulizia.

Per vedere un piano senza modificare i file, eseguire dalla radice:

```powershell
python tools/release_retention.py
```

L’anteprima considera il manifesto locale attuale. Le condizioni della
pubblicazione vengono valutate solo nell’esecuzione automatica. Per tenere
ferma una versione aggiungere un file `KEEP` nella cartella del backup prima
di avviare la release. `dist/KEEP` sospende l’intera pulizia.

### Limiti della selezione

- Sono candidati solo il setup NSIS e la relativa blockmap in `dist` o in
  `local-artifacts/installer-backups/AAAAMMGG-HHMMSS`. Niente rimozioni
  ricorsive. Manifesti, log e rapporti restano consultabili. Per ripetere
  un controllo storico usare la copia indicata dal campo `keep`.
- Sono ammessi solo tag Windows numerici già integrati in main e precedenti
  alla release verificata. In `dist` restano sempre la release corrente e
  le due precedenti disponibili nella cronologia. Tra i backup completi
  viene mantenuto il più recente. Si confrontano i byte tramite SHA-256,
  compreso il manifesto quando si confrontano due backup. File discordanti,
  protezioni, metadati mancanti, link o percorsi non riconosciuti comportano
  l’esclusione. I nomi uguali non provano che due binari siano identici.
- Non rientrano nella selezione profili e backup personali, sorgenti,
  dipendenze, worktree, Android, versioni portatili, modelli, file di recupero,
  ambienti di prova e cartelle di lavoro della release. Le varianti 0.1.0
  precedenti alla convenzione di versionamento sono esplicitamente escluse.
  La 0.2.5 locale per il widget Android (D-0564 e D-0565) è priva di tag.
  La release 0.5.0 ha una copia di lavoro separata che va conservata.

## Profili di preparazione locale

Il comando `npm run release:local -- --dry-run` mostra il piano senza creare
backup o binari. Il profilo predefinito `full` mantiene l'intero `npm run check`.
Il packaging riusa `out/` prodotto dal gate: una sola build, compressione invariata.
Il workflow GitHub segue la stessa regola, mantenendo il gate completo.

Per una piccola correzione esclusivamente visiva a miniature Q&A o relativi CSS:
`npm run release:local -- --profile ui --base <tag-ultima-release-pubblica>`.
Prima verificare il tag su GitHub, recuperarlo con `git fetch origin --tags`
se manca localmente ed esaminare l'intero diff, inclusi i commit
gia presenti: i cambiamenti devono riguardare solo dimensioni, spazi e aspetto,
con comportamento delle chiamate, stato e gestione dati invariati. Il controllo
automatico ammette solo i file UI elencati in `tools/prepare_release.py`, test,
documenti e metadati di versione; rifiuta altri file, nuove dipendenze e modifiche
alla configurazione builder diverse dal percorso delle note. L'elenco dei file
e' un limite aggiuntivo, non sostituisce la revisione semantica del diff.

Il profilo UI esegue inventario, typecheck, lint, tutti i test unitari, contratto
release, scenari Electron Focus/PDF/Q&A e build. I test non eseguiti (Python,
benchmark, updater, raccolte, PDF export e altri scenari Electron) vanno indicati
nel rapporto come fuori perimetro, senza dichiarare il gate completo superato.
Se il cambiamento visivo interessa altri flussi o restano dubbi usare `full`;
non passare a UI per aggirare un fallimento del gate completo.

Entrambi i profili conservano backup con hash e verificano asset, payload NSIS,
corrispondenza build/pacchetto e assenza di dati personali. I log e i tempi sono
in `local-artifacts/release-<timestamp>/`; sorgenti cambiati durante il processo
interrompono la preparazione. Non eseguire due preparazioni contemporaneamente.
Alla fine leggere i risultati, verificare la firma effettiva e seguire la skill
per commit/push, upload e pubblicazione. Il comando locale non pubblica da solo.
Una preparazione fallita conserva backup e log: diagnosticare prima di ripartire;
non ricostruire asset gia pubblicati e non riutilizzare un rapporto per altri sorgenti.

## Firma e permessi

Il flusso usa gli hash dell'updater e supporta la verifica Authenticode prevista
da NSIS quando il pacchetto contiene il publisher configurato. Il workflow
accetta i segreti `WINDOWS_CSC_LINK` e `WINDOWS_CSC_KEY_PASSWORD`; nessun
certificato è stato creato o acquistato da questa implementazione. Con build
non firmate non si deve dichiarare autenticazione del produttore: l'hash del
manifest garantisce coerenza del download, non un'identità indipendente da GitHub.
Prima della distribuzione pubblica definire publisher e firma e provare rinnovi.

La configurazione conserva l'installer assistito e propone l'installazione
per utente. Non migra automaticamente installazioni esistenti per macchina.
NSIS viene avviato in silent con riapertura richiesta; UAC può restare necessario
per installazioni amministrative. Non è previsto rollback automatico dei dati.

## Verifiche e limiti

### Pacchetto 0.3.1 del 19 novembre

Lettura e Q&A: voci 158, 159, 161, 162 e 164 completate; 131 ancora aperta
per campioni insufficienti. Il profilo completo ha superato 954 test unitari,
49 Python, 41 Node, updater, React/Electron con riavvio, raccolte, Sessione
e PDF reali. [Dettagli e limiti](../quality/lettura-qna-2026-11-19.md).

Riutilizzata la build del gate. Verificati 384 file build, nove componenti NSIS
e tre asset del backup 0.2.5. Nessun artefatto personale nel pacchetto.

| Asset | Byte | SHA256 |
|---|---:|---|
| `Lezionify-Setup-0.3.1.exe` | 300328855 | `edc67ff703b2daa7fee73abdd64c12f63815fcd796de5c4f42fbe82250fdec09` |
| `Lezionify-Setup-0.3.1.exe.blockmap` | 305607 | `7d8a2cffd38a83a01bdfa679f4658eca07cb7c886e40c90dacc3b35f05fc393e` |
| `latest.yml` | 2784 | `c16a16f8e0932e17e0fd099d9b41edc7a33826cc997aa09173bf7bf04c8622b4` |

Authenticode: `NotSigned`. Installer estratto e verificato, non eseguito sul
profilo personale. Upgrade Windows reale, UAC e SmartScreen non collaudati.
Release stabile [v0.3.1](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.3.1)
pubblicata sul commit dei binari `5d725205175e63aadb6774c74aef8d75dd655439`.
Tutti e tre gli asset remoti hanno dimensioni e digest coincidenti con i file
locali; il manifesto pubblico scaricato senza credenziali è identico byte per byte.

### Pacchetto 0.3.0 del 18 novembre

Sessione riunisce gli appelli, le bozze e il piano confermato, con esiti,
promemoria e proposta di spaziatura. La versione include il collegamento Android
facoltativo introdotto nel setup locale 0.2.5. Il profilo completo è passato con
954 test unitari, 49 Python, 41 Node, ricerca locale, updater, Electron,
Sessione con riavvio, raccolte e PDF reali.

Il packaging ha riusato la build del gate. Verificati 383 file, nove componenti
NSIS e tutti e tre gli asset del backup 0.2.5. Materiali privati esclusi.

| Asset | Byte | SHA256 |
|---|---:|---|
| `Lezionify-Setup-0.3.0.exe` | 300226781 | `1f753c73038ccc2f35ebb1a290ef000702fc0e56402a9e694bbb334daef3090f` |
| `Lezionify-Setup-0.3.0.exe.blockmap` | 304930 | `a014790d8d86e7b50c6ccf6e2336ccbfd379349f5b82598c6c06986c8cce2939` |
| `latest.yml` | 2022 | `9ed93b227458e497383913e9d96b265fdf77c005ce922c86b86267d28c7a24eb` |

Release stabile pubblicata sul commit `9955c8cfe9c7618cd3c5baa00736b43d0329949a`.
Gli asset pubblici corrispondono ai digest locali e `latest.yml` scaricato
senza credenziali coincide byte per byte con il file locale.
[Release v0.3.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.3.0)

Authenticode ha restituito `NotSigned`. Setup verificato tramite estrazione,
senza eseguirlo sul PC personale. Il collaudo di upgrade tra installazioni
reali, UAC e SmartScreen resta aperto. Google Calendar è una fase successiva.

### Pacchetto 0.2.4 del 17 novembre

Miniature delle slide attive nel Q&A ridotte per lasciare spazio alla risposta,
con ingrandimento e rimozione mantenuti. Gate completo superato: 930 unit,
44 Python, benchmark Node, ricerca locale, updater, Electron con riavvio,
raccolte nell'app compilata e PDF. La regressione nel drawer riproduce la
miniatura precedente di 270 × 180 pixel e verifica dimensioni e ingrandimento.

Verificati 382 file build, nove componenti NSIS e tre backup della 0.2.3;
materiali privati esclusi. Setup 300212145 byte, SHA256
`0d17443c228d45f5aea763c488c3e66dff1f63695d5a98e7e917cd9ed6d5b4b3`.
Installer non firmato e non eseguito; upgrade reale, UAC e SmartScreen restano
non collaudati. Nessuna nuova prova del download modello semantico.

[Release v0.2.4 pubblicata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.2.4)
sul commit `0dd81e62aa192ca384e2a628d05130fcfca35c86`. I tre asset remoti
sono verificati e il manifesto pubblico coincide byte per byte con quello locale.

### Pacchetto 0.2.3 del 17 novembre

Richieste 152–156: ricerca per pertinenza, ragionamento Q&A esplicito,
conteggio del traduttore e dei pannelli operativi, promemoria periodici esami.
Gate completo verde: 930 unit in 76 file, 40 Python, 41 Node, RAG offline,
updater, Electron con riavvio, build, raccolte nell'app compilata e PDF reali.
Controlli mirati finali studio/esami, typecheck e lint passati.
Inventario senza test mancanti, esclusioni o riduzioni. Contratto thinking SDK
con risposte sintetiche, nessun nuovo benchmark Gemini reale.

Verificati 382 file build, nove componenti NSIS e tre backup della 0.2.2.
Runtime confezionato con modello locale e worker PDF passato senza rete AI;
nessun nuovo tentativo del download pubblico non pertinente a questa modifica.
Setup 300212383 byte, SHA256
`7ee6b5b9fbb6ffd8349c1f42bc994b6b90a53ce7d1bb9e08115a8b2a0cf1a000`.
Installer NotSigned, non eseguito; limiti su installazione reale e notifiche
Windows dichiarati nelle note. Nessun materiale personale nel pacchetto.
Il lookup di una bozza senza tag materializzato è coperto dall'helper corretto:
fallback all'elenco autenticato e recupero esplicito sul commit originale dei
binari, con confronto dei soli cambiamenti documentali/test/strumento.
Le quattro nuove regressioni portano la suite Python finale a 44 test passati.

[Release v0.2.3 pubblicata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.2.3)
il 17 novembre sul commit dei binari `c59a00e`. La correzione del solo helper
è pubblicata separatamente in `b3abfed`, senza modificare o ricaricare il setup.
I tre asset remoti hanno dimensioni e digest SHA256 coincidenti con i file
locali. Verificati tag sul commit originale, stato stabile latest e manifesto
pubblico scaricato senza autenticazione identico byte per byte.

### Pacchetto 0.2.2 del 17 novembre

Raccolte Altro e richiesta esplicita di pubblicazione: D-0534–D-0540.
Gate completo passato con 914 unit, 24 Python e 41 Node, RAG offline,
updater, Electron con riavvio, raccolte nell'app compilata, build e PDF reali.
Nessun test escluso. Due worker Vitest evitano contesa I/O senza cambiare
asserzioni o timeout. Il primo gate ristretto aveva impedito FFmpeg e loopback;
la ripetizione autorizzata fuori dal sandbox risolve questi errori.

Runtime confezionato con modello presente e rifiuto del modello corrotto
passati. Il download pubblico aggiuntivo si interrompe durante il trasferimento
in due tentativi: non viene dichiarato riuscito né riutilizzato il rapporto
di una versione precedente. Limite esplicitato nelle note 0.2.2.
Installer non firmato; installazione reale, UAC e SmartScreen non collaudati.
I materiali personali richiesti sono copiati e verificati solo nell'archivio
locale, esclusi da sorgenti, installer e asset pubblici.

[Release v0.2.2 pubblicata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.2.2)
il 17 novembre sul commit `9de8675`. Installer finale 300209742 byte, SHA256
`a62984bafdb045e62aa19736899260da2d9e14cd201dacba855226785e44c3e9`.
Confrontati 382 file build, nove componenti NSIS e tre backup. Installer,
blockmap e `latest.yml` remoti hanno dimensioni e SHA256 coincidenti con i
file locali; manifesto pubblico scaricato senza autenticazione e identico.

### Pacchetto 0.2.1 del 16 novembre

Correzione dell'ordine delle lezioni e richiesta esplicita di pubblicazione:
D-0531 e D-0532. Gate completo passato con 880 unit, 24 Python, 41 Node,
updater su loopback, regressioni Electron con riavvio, build e PDF reali.
Regressione ordine rossa prima della modifica e verde dopo; gate della
ricerca locale e runtime RAG confezionato su profilo temporaneo passati.
Confrontati 378 file build, nove componenti NSIS, manifesto/note e tre backup.

Setup 300207519 byte, SHA256
`849a5775f03db6e6fab29de1f7b7dc95b2a1678d75890591e494617b7a2380a6`.
Installer `NotSigned`, non eseguito. Firma, upgrade tra installazioni reali,
UAC e SmartScreen restano non collaudati e dichiarati nelle note della Release.
La pubblicazione richiesta usa i tre asset verificati della medesima build;
non rappresenta una verifica dei limiti ancora aperti.

[Release v0.2.1 pubblicata](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.2.1)
il 16 novembre sul commit `ec8e3f4` (D-0533). Installer, blockmap e `latest.yml`
risultano caricati con dimensioni e SHA256 remoti uguali ai file locali;
manifesto pubblico scaricato senza autenticazione e confrontato byte per byte.
Il primo caricamento interrotto è stato ripreso con gli stessi binari, senza
rigenerare o sostituire una versione già distribuita.

### Verifiche iniziali 0.2.0

Esito finale del 16 novembre: typecheck, lint, build di produzione e schema
builder superati; suite completa con 880 test unitari, 24 Python e 41 Node.
Regressioni React/Electron generali e persistenza dopo riavvio passate,
come il runner dedicato all'updater, il gate della ricerca locale e i PDF
reali. Un fallimento intermittente del menu corsi è stato riprodotto in un
caso minimo e corretto evitando lo scroll del focus (D-0529); la regressione
minima e la suite Electron completa sono passate dopo la correzione.

Setup `dist/Lezionify-Setup-0.2.0.exe` generato, 300207135 byte, SHA256
`2bf2de3357ce1aad48650ec594db99fbee0da5c91d45ff2df510a039f94ec612`.
Verificati 378 file build, nove componenti estratti dal payload NSIS incluso
`app-update.yml`, manifesto con note e tre backup dell'installer precedente.
Il runtime confezionato passa inferenza isolata, worker PDF, preparazione
esplicita del modello pubblico, recupero vettori e rifiuto modello corrotto.
Il setup è `NotSigned` e non è stato eseguito; nessuna Release binaria pubblicata.

- `tests/unit/appUpdater.test.ts`: consenso, serializzazione, retry, ricevuta,
  fallimenti di preparazione/installazione e gate IPC.
- `npm run test:app-update`: vero electron-updater 6.8.9 su server HTTP loopback
  e profilo temporaneo; versione uguale/minore/prerelease, assenza di download
  preventivo, hash errato e rifiuto del verificatore del publisher. Il verificatore
  del certificato è simulato; il controllo hash e il trasporto sono reali.
- Il medesimo runner verifica la UI React, rinvio, consenso, note sicure,
  fallimento del salvataggio e chiamata esplicita di riavvio. Screenshot sintetico
  ignorato in `local-artifacts/app-update-ui.png`.
- Il passaggio finale a `quitAndInstall` è intercettato nella fixture: non si
  esegue il file EXE sintetico. Non sono state installate due versioni reali,
  verificati UAC/SmartScreen o misurati aggiornamenti differenziali.
- Nessuna Release, tag, installer o certificato viene pubblicato da questi test.
  Prima di distribuire il bootstrap provare davvero upgrade per utente/macchina,
  riapertura, archivio personalizzato e rifiuto UAC in ambiente isolato.

## Release stabile 0.4.0 — 20 novembre 2026

D-0591: gate completo e asset verificati, stessa build per NSIS, compressione
invariata. Setup 300545797 byte, SHA256
`be7e1dc0a38d36f60272083c3cecb191962c0771fb47911c4c8c19b87b081e40`.
385 file build e nove componenti embedded confrontati; tre backup verificati,
nessun artefatto personale incluso. Firma NotSigned; AuditShell passato.
[Collaudi e limiti](../quality/studio-connessioni-2026-11-20.md).
D-0592: [release pubblica stabile latest](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.4.0),
tag sul commit `6deff6916d1876adb983e5bd48a3d72ee3ef0926`.
I tre asset remoti coincidono per digest e dimensioni con i locali; il manifesto
pubblico scaricato senza credenziali è identico byte per byte. Aggiornamento
disponibile, installer personale non avviato.

## Preparazione Windows 0.5.0, 23 novembre

Gate completo verde nel checkout isolato dopo la riattivazione Bluetooth;
983 unitari, 49 Python, 41 Node e tutti gli scenari desktop passati. Setup
ricavato dalla stessa build; validati 384 file, nove componenti NSIS e tre
backup. Verificatore allineato al nuovo pulsante Aggiorna ora senza cambiare
i binari. Setup 300.561.964 byte, SHA256
`673ff8601e38464d9fb16e344de6eabcfaacdfc60adfdc1da1ee7f02a0659b0d`,
NotSigned. [Rapporto e limiti](../quality/coda-qna-widget-2026-11-23.md).
Android 0.1.2 installato sul telefono su richiesta, con dati e abbinamento
conservati tramite aggiornamento sul posto. Nessuna installazione Windows
personale eseguita. [Release Windows 0.5.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.5.0)
pubblicata stabile latest e verificata sul commit `728a4fda876cee32123cb3129fb65c3715fbaf02`.
Digest e dimensioni dei tre asset coincidono; manifesto pubblico anonimo
identico byte per byte. Gli asset sono quelli collaudati, senza ricostruzione.
Upload iniziale interrotto con bozza vuota; stesso installer trasferito con curl,
poi resume dei soli asset mancanti tramite helper e verifica pubblica completa.


## Release 0.6.0 del 23 novembre 2026

Pubblicata e verificata [v0.6.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.6.0), stabile latest, sul commit dei binari `9b09e0a0702600f8709dd5415e4ba957cf05cbeb`.
Le cinque richieste riguardano disconnessione cuffiette, avvisi di due secondi, Pausa compatta, conteggi e bilanciamento delle chiavi Gemini, recupero Q&A con massimo due ulteriori chiamate fisiche. [Collaudi e limiti](../quality/avvisi-chiavi-qna-2026-11-23.md), [note](../releases/0.6.0.md); D-0602–D-0605.

Profilo completo passato: 1976 unitari, 49 Python, 41 Node, periodi Java, Bluetooth Win32, RAG, updater reale e UI, React/Electron con riavvio, raccolte, Sessione compilata e PDF reali. Altri cinque test Node del pilota preesistente e scenari visivi mirati passati. Build unica riusata per il packaging, compressione invariata; verificati 385 file build, nove componenti NSIS e tre backup. Nessun materiale personale nel setup.

| Asset | Byte | SHA256 |
| --- | ---: | --- |
| `Lezionify-Setup-0.6.0.exe` | 300571533 | `c4758fdad6f194895bf41136267647aebfb4582dd4fd1682dccc453bb8973d8f` |
| `Lezionify-Setup-0.6.0.exe.blockmap` | 306300 | `e89941cd394a73829ecd5d8bd31edc49f351e1758673554bfb9e1c5d7ba48caa` |
| `latest.yml` | 2921 | `a4568ea3de90f2412a9f8ebf1a7f74fc25be632e5de70bd108ada2113b73a088` |

Tre asset remoti uploaded con dimensioni e digest coincidenti; manifesto pubblico scaricato senza credenziali identico byte per byte. Authenticode: `NotSigned`. Audit Shell passato; installer non eseguito sul profilo personale. Upgrade su Windows temporaneo, UAC e SmartScreen non collaudati. Il nuovo conteggio locale parte dalle chiamate effettuate con questa versione; nessuna ricostruzione dello storico precedente o misura della fatturazione Google. Nessuna inferenza reale sui materiali personali per questi collaudi.


## Pacchetto 0.7.0 — 24 novembre 2026

Le sole quindici richieste concordate per navigazione, ricerca, scorciatoie e
statistiche sono descritte nel [rapporto](../quality/navigazione-statistiche-2026-11-24.md).
Gate completo passato: 1978 unitari, 49 Python, 41 Node, periodi Java,
Bluetooth reale, RAG offline, updater, React/Electron con riavvio, raccolte,
Sessione e PDF reali. Layout collaudato da 900 pixel e fino al 200% di zoom.

Build unica riusata per NSIS con compressione invariata; verificati 385 file,
nove componenti NSIS e tre backup. Nessun materiale personale nel pacchetto.
Setup 300574402 byte, SHA256
`2ce27be7fa3e60965b098fff899becc160ac44859578e74377b7b7a35ab3b8d7`.
ASAR SHA256 `85b0cb28146ad60264197bce33d4aeca5184ae8075ec9aadb7bfa596721ba6b6`.
Authenticode `NotSigned`; Start risolve l’identità corretta. Nessuna installazione
sul profilo personale; upgrade Windows temporaneo, UAC e SmartScreen non collaudati.
Rapporto completo locale in `local-artifacts/release-20261124-170545/report.json`.
Release stabile latest [v0.7.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.7.0)
pubblicata e verificata sul commit dei binari `08ee3787deba829821e7f2676c8a7422035b0f0f`.
Tutti e tre gli asset remoti sono uploaded, con dimensioni e digest identici ai
file locali; il manifesto pubblico scaricato senza credenziali è identico byte
per byte. Aggiornamento disponibile, installazione personale non eseguita.


## Windows 0.9.0 · 27 novembre 2026

Pubblicata e verificata [v0.9.0](https://github.com/giovannistefanuto/Lezionify/releases/tag/v0.9.0)
sul commit `09f9e61eb7cd3bc6726cfe1fdcf1a65568a97ca5`: previsione accanto
alla lunghezza della dispensa, conferma dei metadati prima dell'importazione
audio, screenshot Full Focus verso Foto di iCloud con ritaglio PDF da fonte,
chiarimento sulle riletture e ritiro della diagnostica ripetitiva di scansione.

Gate completo `release-20261127-130108` e CI Windows del commit verdi.
Build unica riutilizzata per il packaging, compressione invariata; 385 file,
nove componenti NSIS e tre backup verificati, nessun materiale personale.
Setup 353318491 byte, SHA256
`f4e9ea5938272f1b6d91f1c07f08830dddefa8c688119da79c3fe25f5a69477a`.
Tre asset remoti identici ai locali per dimensione e digest; manifesto pubblico
anonimo identico byte per byte. Authenticode NotSigned; identità Start corretta.
Nessuna installazione personale o prova su Windows temporaneo; sincronizzazione
Apple non collaudata. [Diagnosi, prove e limiti](../quality/studio-import-screenshot-2026-11-27.md).
