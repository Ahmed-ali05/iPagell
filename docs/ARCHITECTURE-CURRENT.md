# iPagell — Architettura corrente

[Indice](README.md) · [Snapshot](REPO-SNAPSHOT.md) · [API](API.md) · [Verifiche](VERIFICATION-MATRIX.md)

Aggiornamento: **10 ottobre 2026**, con correzioni puntuali del 19 novembre 2026 su hosting, build e migrazioni. Descrive il runtime pubblicato in Sites **33**, con consultazione annuale, homepage localizzata e semplificazione delle viste; il ridisegno UI e l'accesso con Google di novembre non sono ancora descritti qui (vedi [CHANGELOG](../CHANGELOG.md) e [ridisegno UI](UI-REDESIGN-2026-11-18.md)). Evidenze e limiti sono nella matrice; la cronologia resta in ARCHITECTURE-HISTORY. Il codice attuale prevale sempre sulla guida.

## 1. Runtime, ingressi e navigazione

Node è la toolchain locale/CI, non il server di produzione: Workers implementa le API con `nodejs_compat`. `.nvmrc` seleziona 22.23.4; `scripts/check-node.mjs` impone le release corrette dichiarate in `package.json` prima di installazione, sviluppo, build, preview e controlli. [Analisi e limiti](RUNTIME-SECURITY-2026-10-22.md).

Il sorgente segue Next App Router; `scripts/run-framework.mjs`, Vinext, Vite e il plugin Cloudflare producono client e Worker compatibile con Workers. `vite.config.ts` usa ancora il plugin Sites vendorizzato `sites({ mockAuth: false })`, residuo dell'hosting precedente. Senza `IPAGELL_DEPLOY_TARGET` lo sviluppo e la build locale usano binding segnaposto derivati da `.openai/hosting.json`, che sostituiscono quelli di `wrangler.jsonc` senza concatenarli. `IPAGELL_DEPLOY_TARGET=cloudflare` usa `wrangler.jsonc` ed è il percorso della produzione dal 16 novembre 2026.

- `app/layout.tsx`: lingua, metadata, provider globali, installazione PWA e protezione dell'host canonico.
- `app/page.tsx` e `app/[locale]/page.tsx`: landing SSR italiana e localizzate.
- La [revisione locale del 19 ottobre](PUBLIC-SPACE-2026-10-19.md) introduce quattro destinazioni pubbliche: panoramica, scoperta del diario per capitoli, appunti e media voti. `PublicHeader` mantiene navigazione e cambio lingua coerenti; `PublicLink` attende il salvataggio degli appunti prima di cambiare route. Non ancora pubblicata.
- `lib/i18n/public-routes.ts` e `app/[locale]/[tool]/page.tsx`: route pubbliche localizzate di diario, appunti e calcolatore. Le utility operano nel browser senza account o chiamate di scrittura API.
- `proxy.ts`: lingua iniziale SSR e redirect dagli alias previsti.
- `app/app/page.tsx`: monta `IPagellApp`; `mode=register` apre registrazione. L’ingresso mostra i passi account/recupero/diario; il setup conserva nome e materie in vista e semestre/date nella sezione espandibile dello stesso form. «Continua con Google» (in produzione dal 19 novembre 2026) compare solo se il server ha la configurazione completa; Apple ed email restano pianificati.

Dentro `/app`, `DiaryWorkspace` è identificato dall'account e gestisce viste Home, Agenda, Voti, Assenze, Statistiche e Classi. Dal [ridisegno del 18 novembre](UI-REDESIGN-2026-11-18.md) la barra mobile e il gruppo principale della barra laterale contengono Home, Agenda, Voti, Appunti e Classi; Assenze è in un gruppo secondario della barra laterale e, come Statistiche e Impostazioni, in fondo alla Home. Statistiche si apre anche dal collegamento in Voti; le Impostazioni anche dall'avatar dell'account (telefono) e dalla scheda account della barra laterale. Appunti è una vista del workspace, con ingresso anche da Home, Agenda e materia in Voti; aperta dalla barra non mostra il ritorno al contesto. Non è una route pubblica. Query `view=agenda`, `view=classes`, `action=grade` e hash `join=` sono ingressi client; `uiLocale` è un ponte temporaneo per la lingua.

Agenda viene montata al primo accesso e conservata quando nascosta: calendario/elenco, filtro, mese e giorno restano nel workspace. `components/agenda-list.tsx` rende le aperte per Scadute/Oggi/Prossime, con storico completate/annullate montato su apertura. `lib/agenda-list.ts` ordina gli istanti e classifica il giorno locale senza mutare dati; la vista ricontrolla il giorno al ritorno e ogni minuto. Annullate escluse dal riepilogo aperto; il calendario limitato a sei rende un ingresso all’elenco completo. Il workspace conserva filtro periodo, conferme e callback di scrittura. La vista Classi conserva selezione e cache in memoria per classe. Cambi di contesto che lasciano un editor attendono `flushOpenNotes()`; un errore blocca il cambio anziché fingere un salvataggio. Questi stati non sono una preferenza persistente fra sessioni.

Voti e Statistiche condividono `GradeScope` nel workspace: Periodo / Anno / Storico, default anno del periodo corrente. `lib/grade-scope.ts` filtra per appartenenza `semesterId` ed etichetta `schoolYear` esatta, include archiviati e risolve ID rimossi/importati senza mutare dati. Scope e materia selezionata sono UI, esclusi da schema/backup; il ritorno ai voti conserva anche la posizione. Il filtro non modifica `currentSemesterId`, Home, Agenda, Assenze o tool browser. `EntryDialog` seleziona un periodo reale solo per il nuovo voto. Media/trend usano i singoli voti inclusi e i pesi correnti; nessuna media delle medie dei periodi. Le date dei periodi non decidono l’appartenenza: `overlappingPeriods`, `periodLongerThanYear` e `gradePeriodMismatch` producono solo avvisi non bloccanti (periodi sovrapposti o più lunghi di un anno nel form e nell’elenco Impostazioni, data del voto fuori dal periodo con proposta dell’unico periodo attivo che la contiene). Import e validazione accettano ancora i periodi sovrapposti.

### Gerarchia UI del 10 ottobre (Sites 33)

`components/action-menu.tsx` riusa DropdownMenu Radix: operazioni secondarie del singolo elemento nei menu contestuali, navigazione e comandi frequenti visibili. Non esiste un pulsante generale Azioni. La chiusura del menu restituisce il focus al trigger prima di aprire una finestra. Agenda ha una barra unica per vista/origine/azioni/inserimento; Classi mantiene creazione e ingresso visibili, con inviti nella sezione di gestione. Voti mostra sempre le materie con la media e tiene il simulatore chiuso inizialmente; il filtro di ambito resta visibile. Assenze espande il riferimento solo su richiesta. Lingua e tema sono in Impostazioni; il normale salvataggio ha un indicatore compatto, mentre problemi e conflitti mantengono i percorsi di recupero esistenti. Nessuna modifica a payload, formule o permessi. [Analisi e decisioni](UX-SIMPLIFICATION-2026-10-10.md).

`components/related-notes.tsx` condivide i riquadri della stessa materia e il ritorno del focus al titolo nei due lettori. Selezione e transizione sono stato UI; nessun endpoint, payload o dato persistente aggiunto.

### Rifinitura delle interazioni — 15 ottobre 2026

Feedback di pressione limitato ai comandi pertinenti, transizioni coordinate di finestre/menu, chiusura 44×44 px e ritorno del focus a un riferimento esplicito quando il trigger originale viene smontato. Titoli mobili su più righe, selezione mobile con `aria-current`, schede Impostazioni adattive al testo ingrandito. Superfici opache e preferenze di movimento ridotto conservate. [Analisi, file e verifiche](APPLE-DESIGN-2026-10-15.md).

### Rifiniture dopo il login — 3 dicembre 2026

`[data-slot="native-select"]` definisce bordo, sfondo e altezza in `app/globals-new.css`: le utility colore Tailwind non hanno una mappatura `@theme`. In `EntryDialog` il blocco `.entry-footer` tiene insieme azioni ed errori di salvataggio, fisso in basso solo se la finestra è alta più di 520 px. `StatsView` usa barre orizzontali con altezza legata al numero di materie e spegne le animazioni se le riduce l'account o il sistema. Solo interfaccia, non pubblicato.

### Impostazioni — 3 dicembre 2026

`SettingsDialog` riceve `section` (`school`, `appearance`, `data`, `account`), scelta da `openSettings()` in base al comando che la apre; `reauthOutcome` parte da `account`. La sezione scelta è solo stato UI. Contenuti, conferme e chiamate di `AccountOverview`, `AccountSessions`, `AccountSecurity`, backup e uscita non sono cambiati. Nelle Impostazioni i pannelli che i documenti precedenti collocano in «Preferenze» sono ora in Account o Dati e backup.

### Home, Voti e Agenda — 3 dicembre 2026

Home divide `.dashboard-grid` in `.dashboard-main` (scadenze) e `.dashboard-side` (voti, appunti, collegamenti): due colonne da 1100 px, una sotto, sempre in ordine DOM; il diario vuoto resta a una colonna. In Voti `.grades-board` contiene `.grade-overview` (gruppo di pulsanti con `aria-pressed`) e il registro; `showSubject` scorre al registro solo se è fuori vista e senza animazione con Riduci movimento. In Agenda il riepilogo accanto al calendario è visibile a ogni larghezza; da 981 px il calendario è sticky. Su puntatore fine i collegamenti delle righe sono alti 32 px, al tocco 44 px.

### Modifica delle voci — 3 dicembre 2026

`EntryDialog` riceve `editingEntryId` e legge la voce una sola volta all'apertura. `lib/entry-edit.ts` applica i campi alla voce corrente dentro la recipe di `session.commit()`: ordine e campi non mostrati restano, una voce mancante genera `MissingEntryError` senza scritture. Una scadenza non toccata conserva l'istante originale. `AgendaList` offre la modifica solo alle voci senza `shared`. Non pubblicato.

### Campi data su iOS — 15 ottobre 2026

`NativeDateInput` separa bordo/padding dal controllo nativo data/ora; le colonne dei moduli possono restringersi senza espandere il pannello. Riutilizzato negli otto campi data/ora esistenti. Selezione nativa, validazione e payload restano quelli correnti. [Causa, correzione e limiti](IOS-DATE-OVERFLOW-2026-10-15.md).

## 2. Quattro percorsi dei dati

| Percorso | Stato locale | Stato remoto | Regola di scrittura |
|---|---|---|---|
| Diario personale | `ipagell-db`, store `accounts` | `diaries.payload` | Snapshot completo e CAS revisione |
| Attività della classe e agenda collegata | Cache agenda per account; cache vista in memoria | Eventi e sottoscrizioni normalizzati | Scritture online, revisione e permessi |
| Appunti personali | `ipagell-notes-db`, record remoto + bozza + eventuale `inFlight` | `personal_notes`, sequenza per account | Commit locale, outbox e riconciliazione per nota |
| Appunti della classe | Bozze private in `classDrafts` | `class_notes`, materie di classe e pin per membro | Commit locale della bozza; anteprima e conferma online |

Le note e le sottoscrizioni non vengono inserite in `SchoolData`: un vecchio client del diario non le elimina salvando lo snapshot. Una classe non riceve voti, assenze, preferenze o testi personali non copiati esplicitamente.

## 3. Identità e confini HTTP

`lib/server/auth.ts` risolve la sessione iPagell dal cookie; nessun header ChatGPT autentica un account. Token sessione e codice recupero sono conservati come digest; password con scrypt in `lib/server/password.ts`. I dettagli e i limiti sono in [SECURITY](../SECURITY.md).

Registrazione account e primo diario sono due operazioni: `POST /api/auth/register`, poi `POST /api/account`. Un account con `diary: null` è in onboarding. Login emette una sessione; recupero ruota il codice e invalida le sessioni; cambio password mantiene il codice ma incrementa `auth_version`. Un proprietario deve trasferire o eliminare le classi prima di cancellare l'account.

**Accesso con Google (18 novembre 2026, in produzione dal 19 novembre).** Flusso authorization code con PKCE S256, scope `openid` soltanto: iPagell non legge né conserva email, nome o foto. `GET /api/auth/providers` dice solo se Google è pronto. `POST /api/auth/oauth/google/start` (same-origin, conferma età/regole implicita nel clic) crea una riga `auth_transactions` (state come digest, nonce, TTL 10 minuti, massimo 3 in attesa per browser) legata al cookie `__Host-ipagell-oauth-browser`; il verifier PKCE non è salvato ma ricalcolato come HMAC dal token di quel cookie. `GET /api/auth/oauth/google/callback` rivendica la transazione una sola volta, scambia il code, verifica l'ID token con `jose` (JWKS Google, RS256, issuer, audience, `azp`, nonce, scadenza) e in un solo batch D1 consuma la transazione, crea all'occorrenza account + identità `(issuer, subject)` e la sessione. Nessun collegamento per email. Gli account Google hanno un handle tecnico casuale `u_…` e il marcatore `none$google` al posto degli hash: non è un hash, non verifica mai alcuna password e non costa CPU (decisione del proprietario del 18 novembre, che sostituisce «niente hash fittizi» di W7 perché D1 non può rendere `password_hash` facoltativa senza ricostruire una tabella con figli a cascata). Questi account non hanno cambio password né codice di recupero. Per eliminarli serve una conferma Google senza uscire ([fase B](ACCOUNT-REAUTH-FASE-B-2026-11-25.md)): transazione `purpose='reauth'` legata ad account, sessione e `auth_version`, `login_hint` con il `sub`, verifica nel callback di stessa sessione e stessa identità, poi una riga `auth_grants` monouso di 10 minuti che l'eliminazione consuma nello stesso batch. `GET /api/auth/security` dice al pannello se la conferma è valida e, dalla [fase C](ACCOUNT-PANNELLO-FASE-C-2026-11-25.md), data di creazione e provider collegati per il pannello «Account» (`components/account-overview.tsx`). L'handle `u_…` non compare mai nell'interfaccia: l'eliminazione si conferma con una parola fissa localizzata. Funziona solo in modalità `legacy` (schema 0007+0008). Il coordinatore epoch del browser e il collegamento ad account esistenti non sono implementati.

**Dispositivi connessi (fase A, 25 novembre 2026, in produzione dallo stesso giorno).** Dalla migrazione 0009 ogni sessione registra `created_at`, `last_seen_at`, `method` (`password`/`google`) e `client`, un codice chiuso `browser.sistema` calcolato da `lib/server/session-client.ts` (client hints, poi User-Agent; mai IP né User-Agent grezzo). `lib/server/session-repository.ts` contiene tutto l'SQL delle sessioni: `resolve` (usato da `identity()`, aggiorna `last_seen_at` al massimo ogni 15 minuti e ignora un errore di scrittura), `insert` (login, registrazione), elenco, revoca singola o di tutte le altre, e la potatura (righe scadute o con `auth_version` superato, poi limite di 20 per account). La sessione Google è inserita dal batch di `finishGoogleLogin` con gli stessi campi e potata dopo il callback. `GET/POST /api/auth/sessions` espone un `id` derivato (SHA-256 del digest), mai il digest; revocare cancella le righe senza incrementare `auth_version` e senza riautenticazione. L'interfaccia è `components/account-sessions.tsx` in Impostazioni → Preferenze; un dispositivo revocato riceve 401 e passa allo stato `expired` già esistente. Progetto e scelte: [fase A](ACCOUNT-SESSIONI-FASE-A-2026-11-25.md).

`lib/server/http.ts` applica Origin same-origin, rifiuto Fetch Metadata cross-site, JSON e lettura streaming con limite. Gli endpoint privati rispondono `private, no-store`; le API non entrano nella cache PWA. `expectedUserId` e `X-IPagell-Account` rilevano cambio account, senza sostituire cookie e proprietà.

Classi richiede `IPAGELL_CLASSES=enabled`, membership corrente e ruolo. `lib/server/note-http.ts` richiede anche contratto Appunti 2 su note personali, condivise, pin e archivio autore. Le route materie della classe usano gli stessi controlli di account/membership ma non richiedono l'header del formato note. [Contratto API](API.md) documenta corpi, eccezioni e codici.

Il progetto account standard **W7/prompt 04 è completato come architettura**, nell’audit account: credenziali separate, espansione e cutover/contrazione verificata, callback e policy. Il candidato W8-A security supporta lo schema Sites 39 invariato: modalità `legacy-unexpanded` solo quando mancano tutti gli oggetti dell’espansione e accounts ha esattamente le sei colonne legacy. Ogni scrittura auth e l’emissione sessione ripetono la verifica; uno schema parziale fallisce chiuso. Password/recovery in accounts restano autorevoli. La 0007 mai pubblicata e il suo snapshot sono rinviati in `operations/w8a/deferred-expansion/`, fuori dal runner Sites. Per compatibilità futura l’adattatore conserva schema 7/legacy e 8/credentials, con singleton assente/ignoto/paused bloccato e nessun fallback a credenziali obsolete. Il runbook espansione conserva i gate amministrativi e restore per il ciclo rinviato. Nessun provider o cutover. La prova privata HTTPS/rollback del Worker è registrata nella preparazione; non attesta restore DB.

## 4. Sessione e sincronizzazione del diario

La conferma di accesso `authenticate()` verifica l’identità prima di lasciare il form: un errore di rete/attivazione conserva la schermata e il codice di recupero, senza aprire la copia offline di un altro account.

`hooks/use-diary.ts` è un adattatore React di `createDiarySession()` in `lib/diary-session.ts`, sottoscritto con `useSyncExternalStore`. Il controller mantiene una coda unica per load, commit, sync e logout; ticket di generazione invalidano risultati pendenti dopo cambio account o smontaggio.

```text
azione UI → recipe su copia dei dati → diarySchema
  → IndexedDB dirty=true, confronto atteso nella transazione
  → aggiornamento UI → PUT /api/diary
  → sessione + expectedUserId + CAS SQL revisione
  → IndexedDB pulito solo dopo conferma e commit locale
```

`lib/account-storage.ts` confronta e scrive atomicamente lo snapshot locale atteso. Questo protegge anche da una seconda scheda, oltre alla coda in memoria. Non c'è merge automatico o CRDT. Un 409 può confermare una risposta persa solo se il server contiene tutti i campi del medesimo snapshot; altrimenti il draft resta in conflitto. La copia server viene scelta esplicitamente dopo aver conservato il backup.

Stati: `saved`, `saving`, `offline`, `conflict`, `device-conflict`, `error`, `expired`. Fasi: `loading`, `anonymous`, `onboarding`, `ready`, `error`. Riprova su `online` e ritorno visibile; il listener `storage` rileva cambio dell'account attivo.

Solo un fallimento di rete della richiesta di identità permette il fallback alla copia del puntatore locale attivo. Un 401 o un errore storage dopo identità autenticata non può aprire l'account precedente. `ipagell-db` versione 2 contiene `accounts` e `state` legacy; il puntatore è `ipagell-active-account-v2`. Le preferenze correnti fanno parte dello snapshot.

### Appunti pubblici senza account — 19 ottobre, locale

`components/public-notes.tsx` riusa editor, lettore e PDF degli appunti. Una singola bozza risiede nel database IndexedDB separato `ipagell-public-notes-v1`, store `draft`, chiave `current`. `lib/public-notes.ts` valida il formato e confronta atomicamente la revisione: un’altra scheda non può sovrascrivere una bozza più recente. Debounce e flush riusano `useNoteAutosave`; gli errori lasciano il testo esportabile e una bozza illeggibile non viene rimpiazzata automaticamente. PDF e Markdown sono generati nel browser; il PDF pronto si invalida dopo modifiche. Questo foglio non è sincronizzato con l’account e non promette disponibilità offline della pagina.

## 5. Classi, attività e sottoscrizioni

`components/classes-view.tsx` coordina elenco/dettaglio, membri e inviti; `ClassEventsPanel` gestisce attività. Gli inviti si caricano aprendo gestione. Elenco e dettaglio vengono letti separatamente; le cache di vista in memoria si aggiornano al ritorno quando obsolete. [Prestazioni e limiti](CLASSI-PERFORMANCE.md).

`lib/classes/permissions.ts` e i repository SQL verificano proprietà e ruoli. La creazione classe crea il proprietario ma non un invito automatico. I codici sono generati separatamente e conservati come digest; un ex membro richiede un invito successivo alla partenza. `membersVisible` non è applicato come controllo di occultamento dell'elenco.

Le attività conservano `class_events.subject` come etichetta, anche per vecchi client. Le materie normalizzate `class_subjects` servono agli appunti; migrazione e trigger seminano le etichette esistenti senza convertire gli eventi in riferimenti privati.

`hooks/use-class-agenda.ts`, `lib/classes/agenda-coordinator.ts` e `class-event-repository.ts` gestiscono sottoscrizioni con snapshot dell'evento e campi personali separati. Home e Agenda uniscono `data.agenda` e le sottoscrizioni soltanto per visualizzazione. Il coordinatore protegge pending concorrenti e applica una lettura finale coerente. La cache `ipagell-class-agenda-v1:<userId>` è validata, distinta dal diario e rimossa su fine sessione.

Refresh all'avvio, ogni 30 secondi se visibile, su online/visibilità. Le mutazioni richiedono connessione. Trigger conservano snapshot dopo uscita, rimozione, annullamento o cancellazione; detach volontario interrompe il collegamento e rende modificabili i campi della copia personale. Nessun push o aggiornamento istantaneo garantito.

## 6. Appunti: persistenza e riconciliazione

`hooks/use-notes.ts` coordina lettura, outbox personale e bozze di classe. IndexedDB `ipagell-notes-db` versione 2 contiene `personal`, `classDrafts`, `meta`; i dati sono separati per `userId`. Il record personale è `remote`, `draft`, `localVersion` e l'opzionale `inFlight`. Meta conserva cursore/completamento e piano d'import.

`lib/notes/reconcile.ts` contiene transizioni pure applicate da `storage.ts` nella stessa transazione di lettura/check/scrittura. Il confronto atteso distingue contenuto e ID di mutazione dai metadati aggiornati dalla sincronizzazione. Una vera scrittura di un'altra scheda o un conflitto remoto resta protetta.

```text
editor → coda autosave → transazione della bozza
  → conferma locale → aggiornamento vista, best effort
  → snapshot inFlight persistito → richiesta API
  → conferma della stessa mutazione → transazione di riconciliazione
  → bozza successiva rebased oppure copia pulita
```

Una risposta persa ritenta l'esatto payload `inFlight`. La conferma dell'antenato aggiorna revisione/formato della bozza successiva senza cancellare il testo nuovo. Un risultato diverso diventa conflitto; pagine vecchie non regrediscono nota o cursore. Rifiuti definitivi 400/413 liberano la richiesta respinta; errori di rete conservano il payload incerto. Draft incompleti o non canonici non vengono inviati. Il loop è limitato e riprogramma il lavoro restante.

Il cursore personale `changeSeq` è aggiornato insieme alla pagina ricevuta. D1 verifica quote, revisioni, ID di mutazione e `expectedContentFormat`. Tombstone comunica eliminazioni senza confonderle con note mancanti. `BroadcastChannel` notifica aggiornamenti locali ma non è l'autorità delle scritture.

La bozza di classe resta privata sul dispositivo, conserva la revisione del testo inizialmente aperto e non viene pubblicata per un refresh o una riconnessione. `Controlla e condividi` salva, apre anteprima, poi richiede conferma. Membership, autore e moderazione sono verificati dal server. Dopo uscita l'autore può recuperare o ritirare solo i propri testi; cancellazione classe stacca `classId`, non cancella automaticamente gli appunti dell'autore. Il pin di classe è per membro.

Le materie personali sono ID del diario, indipendenti dal semestre; quelle di classe sono un elenco separato. Rinomina/archiviazione/eliminazione conserva i nomi storici nelle note. Le copie fra spazi hanno nuovi ID e richiedono materia nello spazio di destinazione: non c'è sincronizzazione fra copie.

## 7. Editor, formato e recupero

`components/note-editor.tsx` usa ProseMirror con schema chiuso: paragrafi, titoli di sezione, elenchi, testo, grassetto e a-capo. `lib/notes/format.ts` è parser/serializzatore condiviso da lettura, estratti, ricerca, anteprima e PDF. `plain` resta letterale; i comandi di formattazione convertono a `md-lite-v1` solo se rappresentabile. Il server richiede serializzazione canonica. Nessun HTML della nota viene inserito nel DOM; `NoteContent` rende nodi React ammessi.

La toolbar resta montata in editing, sopra il corpo su desktop e dopo il corpo su mobile; menu mobile verso l'alto. Bookmark e normalizzazione della selezione in `editor-selection.ts` preservano testo/schema durante comandi, selezione completa e composizione. Un comando oltre limite o fallito ripristina lo stato precedente; errori di salvataggio permettono retry e copia/download del testo.

`lib/notes/autosave.ts` e `hooks/use-note-autosave.ts` condividono un writer per editor, debounce 700 ms, flush su cambio vista e visibilità. Richieste sovrapposte condividono il lavoro in corso e includono modifiche sopraggiunte; un errore lascia dirty per il retry. Prima di unload dirty il browser riceve un avviso, ma l'evento non garantisce l'esecuzione completa di operazioni asincrone. Una chiusura senza modifica non crea una bozza vuota.

`NoteExportDialog` apre l’export dal menu dei lettori personale e di classe. `NoteExport` carica `lib/notes/pdf.ts` su richiesta, con font locali e licenze versionate. Produce PDF con titolo/materia/data e testo strutturato, offre download/apertura/condivisione quando disponibili; Markdown è secondario, plain ha anche `.txt`. Non genera DOCX. Per comportamento e limiti: [Editor Appunti](APPUNTI-EDITOR-SPEC.md).

## 8. Backup, import e uscita

`lib/notes/backup.ts` esporta V3: diario/preferenze, note personali, bozze/conflitti, bozze di classe e snapshot delle proprie note condivise. `contentFormat` è esplicito; `inFlight` non è portabile. Export completo aggiorna il personale e legge l'archivio autore; una failure richiede conferma di `device-only`. Agenda collegata è esportata come copia personale senza membership/inviti.

Il parser accetta V1 diario, V2 interpretato `plain`, V3 con formato. File V2/V3 massimo 24 MiB; V1 massimo 1.500.000 byte. L'import V1 sostituisce il diario e conserva note correnti. V2/V3 verifica quota, rimappa ID di diario/materie/note e registra un piano locale riprendibile; il diario viene sostituito, gli appunti aggiunti, i testi di classe diventano copie personali. Non ricrea classe né pubblica. La busta HTTP del diario mantiene limite separato 1.500.000 byte.

Prima di export, import o logout si esegue il flush degli editor. Con note/bozze pendenti il logout offre export e conserva il loro archivio per lo stesso account; senza pending può rimuoverlo. La copia del diario attiva è gestita separatamente dalla sessione. Cancellazione account e cambio password non cancellano file scaricati o archivi di altri dispositivi. [Guida utente](GUIDA-UTENTE.md) e [Sicurezza](../SECURITY.md).

## 9. Lingue, voti e PWA

it/de/fr/en: cataloghi con chiavi e placeholder verificati, scelta interfaccia in localStorage separata dall'account e dai payload. URL pubblici influenzano SSR e ponte iniziale; contenuti utente non vengono tradotti. Le landing e utility hanno sedici URL canonici nella sitemap; `/it` è alias e `/app` noindex. [I18N](I18N.md).

`lib/grading.ts` centralizza scala `numeric-1-6`, sufficienza 4, parsing e precisione. `lib/calculations.ts` mantiene media ponderata per voto×tipo e generale per coefficiente di materia. Il calcolatore pubblico riusa l'aritmetica con pesi inseriti dall'utente, senza chiamare API; i valori validati si conservano nel `sessionStorage` della scheda durante la navigazione pubblica. Altre scale e selezione dello schema non sono implementate. [Sistema voti](GRADING-SYSTEM.md).

`InstallAppProvider` registra il service worker in produzione su landing/app; il calcolatore non richiede installazione. `scripts/generate-precache.mjs` trasforma il template in `dist/client/sw.js`, includendo asset con hash e manifest localizzati. Shell network-first, asset ammessi cache-first, esclusione API/RSC; nessun `skipWaiting()`. La visita al calcolatore non deve sostituire da sola la shell offline. Notifiche da codice dell'app aperta, senza scheduler push. Installazione e tastiera su device fisici restano verifiche distinte.

## 10. Schema, controlli e produzione

[Inventario](REPO-INVENTORY.md): 23 tabelle e 10 migrazioni: 0000–0006 identiche a Sites 39, 0007 espansione solo schema e 0008 bootstrap in modalità legacy, applicate al D1 di produzione il 19 novembre 2026 (stato `7/legacy`, piano W8-B); 0009 (25 novembre, metadati delle sessioni: solo colonne facoltative più riempimento delle sessioni aperte) non è ancora applicata in produzione; route/metodi, script e dipendenze verificati dal sorgente. Le migrazioni 0005/0006 aggiungono appunti, materie, pin e formato; non modificare SQL già pubblicato. `diaries.user_id` non ha FK SQL verso accounts: la cancellazione passa dalle API transazionali.

`npm run check` comprende lint, TypeScript, test, cataloghi, inventario e link documentali. `release:prepare` aggiunge build/precache. La CI include audit dipendenze e prove auth/restore su D1 locale sintetico; non esegue le suite API/browser e non pubblica. Risultati reali e lacune: [Matrice di verifica](VERIFICATION-MATRIX.md).

Dal 16 novembre 2026 la produzione è il Worker `ipagell` di `wrangler.jsonc` sull'account Cloudflare del proprietario, con D1 `ipagell-live` (binding `DB`, UE) e pubblicazione tramite `npm run deploy:cloudflare` (build, migrazioni remote, deploy). Il progetto Sites in `.openai/hosting.json` resta solo come riferimento storico (dominio spostato sul Worker il 16 novembre 2026); i suoi dati non sono stati trasferiti. Push GitHub non pubblica. [Procedura e stato della migrazione](DEPLOYMENT.md).

Questa architettura non certifica dati reali, restore infrastrutturale, performance massime, accessibilità completa, sicurezza indipendente o tutti i device. AI, file/R2, annunci, chat e co-scrittura restano fuori dal runtime attuale.

## Laboratorio Spazio Studio L1 (7 ottobre 2026)

`experiments/study-local` è una build Vite separata su origine localhost dedicata, con lockfile
proprio per PDF.js/LiteRT-LM/hash. Nell’area L1 originali ed estratti rimangono in memoria; pesi
verificati nella cache IndexedDB dedicata. La copia esplicita in L2 li rende persistenti
nell’archivio separato descritto sotto. Parser in module worker, embedding in classic worker,
job annullabili e fonti con hash/pagina/intervalli UTF-16. Nessuna dipendenza da `SchoolData`,
Appunti, account o API; nessun asset AI nel precache principale. Il rapporto L1
distingue benchmark sintetico riuscito e qualifiche ancora mancanti. Il successivo L2 aggiunge `study-graph-v1`,
mappa manuale e IndexedDB `ipagell-study-lab-archive-v1`: un record atomico per profilo
sintetico con revisione CAS, originali, estratti, grafo/stato personale e cronologia.
Export/ripristino `study-backup-v1` separato dal diario, tombstone contro riscritture dopo
cancellazione. Una materia per profilo; nessuna autenticazione o integrazione nell’app.

Il banco L3, aggiunto l’8 ottobre, mantiene le proposte fuori
dall’archivio L2. Pesi E2B fissati in OPFS, hash incrementale prima di ogni uso, quota
per copia temporanea e comando di download separato. Generatore e embedding in classic
worker distinti e sequenziali, watchdog per sezione e invalidazione al cambio contesto.
Prompt/schema `study-proposals-v1`, riferimenti ai chunk L1 e diff di sola lettura senza
note/stato personale. Nessun modello qualificato; accettazione e integrazione restano sospese.


La ripresa dell'8 ottobre conserva gli esiti originali e
corregge il criterio L1 impossibile. Pagine di sviluppo a corpus sintetico fisso isolano
risposta finale/tempi L3 e confronto 270M su campione distinto; sono escluse dalla build.
Il trasporto L3 invia la richiesta nel messaggio utente e distingue contenuto/canali.
Alias locali dei riferimenti vengono riconvertiti e validati contro le fonti canoniche;
il contratto persistente L2 rimane manuale e le proposte non sono applicabili.
