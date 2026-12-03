# Documentazione di iPagell

[Repository](../README.md) · [Software pubblicato](https://ipagell.website)

Indice riordinato il **3 dicembre 2026**. Analisi, piani e storia dei rilasci non sono in questa repository. Codice, test locali, CI GitHub e produzione sono evidenze distinte: una build o un push non attestano un deploy.

## Fonti correnti per argomento

Le guide restano direttamente in `docs/`, nei percorsi richiesti da `AGENTS.md`. La fonte principale descrive l'argomento; sintesi, piani e rapporti rimandano a essa. In caso di divergenza prevale il codice corrente, da leggere prima di una modifica.

| Esigenza | Documento |
|---|---|
| Usare il diario, gli appunti o le classi | [Guida utente](GUIDA-UTENTE.md) |
| Orientarsi prima di modificare il codice | [Snapshot corrente](REPO-SNAPSHOT.md), [Architettura corrente](ARCHITECTURE-CURRENT.md) |
| Runtime, componenti e persistenza | [Architettura corrente](ARCHITECTURE-CURRENT.md); [Architettura e dati](ARCHITETTURA.md) è una sintesi |
| Appunti personali/classe, copie, sincronizzazione e backup V3 | [Specifica Appunti](APPUNTI-SPEC.md) |
| Formato, selezione, comandi, salvataggio ed export delle note | [Specifica Editor](APPUNTI-EDITOR-SPEC.md) |
| Gruppi, attività, ruoli e inviti | [Classi](CLASSI.md), con contratti e permessi nel documento API |
| Cataloghi, lingua, route pubbliche e PWA localizzata | [Internazionalizzazione](I18N.md) |
| Scala 1–6, formule, utility pubblica e limiti dei metodi alternativi | [Sistema voti](GRADING-SYSTEM.md) |
| Endpoint, payload, autorizzazioni ed errori | [Contratto API](API.md) |
| Installazione, D1 locale, verifiche e incidenti | [Manutenzione](MANUTENZIONE.md) |
| Pubblicare | [Sviluppo e pubblicazione](DEPLOYMENT.md) |
| Capire quali affermazioni sono dimostrate | [Matrice di verifica corrente](VERIFICATION-MATRIX.md) |
| Route, tabelle, migrazioni, script e versioni esatte | [Inventario generato](REPO-INVENTORY.md) |
| Protezione dati e segnalazioni | [Sicurezza](../SECURITY.md) |
| Evoluzione e rilasci | [Changelog](../CHANGELOG.md) |

## Riferimenti complementari

| Documento | Ambito |
|---|---|
| [Prestazioni Classi](CLASSI-PERFORMANCE.md) | Diagnosi della cache e misure locali registrate; comportamento in Architettura corrente, limiti nella matrice |
| [Elenco Agenda](AGENDA-LIST-2026-10-10.md) | Analisi, stati, ordinamento e limiti della revisione del 10 ottobre |
| [Reference UX](UX-REFERENCE.md) | Direzione di progetto e resoconti cronologici; non è una lista di funzioni già consegnate |
| [Semplificazione UI del 10 ottobre](UX-SIMPLIFICATION-2026-10-10.md) | Analisi delle viste, decisioni applicate localmente e limiti della verifica |
| [Ridisegno UI del 18 novembre](UI-REDESIGN-2026-11-18.md) | Analisi preliminare, sistema visivo blu/Liquid Glass e interventi su spazio pubblico e app |
| [Contribuire](../CONTRIBUTING.md) | Procedura per modifiche, verifiche e documentazione |

## Piani e proposte

Questi documenti contengono lavoro aperto o decisioni da implementare. Le parti concluse rimangono datate; per sapere cosa esiste oggi usare le fonti correnti sopra.

| Documento | Ruolo |
|---|---|
| [Più scale di voto — 19 novembre](MULTI-SCALA-VOTI-2026-11-19.md) | Analisi di prodotto: scale prioritarie, modello leggero con scala per voto, UX del setup e fasi; nessuna implementazione |
| [Conferma Google senza uscire (fase B) — 25 novembre](ACCOUNT-REAUTH-FASE-B-2026-11-25.md) | Transazione `reauth`, conferma monouso in `auth_grants`, eliminazione dell'account Google senza logout; implementata e pubblicata il 25 novembre |
| [Fase C — pannello Account chiaro](ACCOUNT-PANNELLO-FASE-C-2026-11-25.md) | Metodi d'accesso e data di creazione nelle Impostazioni, niente handle `u_…`, conferma di eliminazione Google con parola fissa, avviso sul doppio account; implementata e pubblicata il 25 novembre |
| [Fase A — sessioni visibili e revocabili](ACCOUNT-SESSIONI-FASE-A-2026-11-25.md) | Progetto ed esito: migrazione 0009, API `/api/auth/sessions`, «Dispositivi connessi», prove e testi legali; implementato e pubblicato il 25 novembre |

## Mantenere i documenti in pari

1. Leggere `AGENTS.md` e il codice coinvolto: il sorgente prevale sulla documentazione.
2. Aggiornare la fonte corrente insieme alla funzionalità, senza duplicarne il contratto nei piani. Aggiornare questo indice quando un documento viene aggiunto o tolto.
3. Se cambiano route, schema, migrazioni, script npm o dipendenze, eseguire `npm run docs:generate` e includere l'inventario nel commit.
4. Eseguire `npm run docs:check` e `git diff --check`. Il controllo verifica inventario e collegamenti locali, rifiutando anche destinazioni ignorate da Git; non certifica prosa, infrastruttura o compatibilità su telefono.
5. Registrare l'esito reale in changelog e matrice; aggiornare i riferimenti di pubblicazione soltanto dopo un deploy riuscito.

- [Correzione del blocco CI delle dipendenze, 10 ottobre 2026](DEPENDENCY-SECURITY-2026-10-10.md): tre cause, patch verificata e manutenzione.

Ultimo aggiornamento delle dipendenze: **Sites 34**, 10 ottobre 2026; [analisi e manutenzione](DEPENDENCY-SECURITY-2026-10-10.md).

- [Sicurezza runtime e dipendenze — 22 ottobre 2026](RUNTIME-SECURITY-2026-10-22.md): avvisi PHP/Node/Vite, perimetro applicabile, correzioni e prove.
