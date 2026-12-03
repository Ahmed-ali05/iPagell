# Sviluppo e pubblicazione

[Indice](../README.md) · [Manutenzione](MANUTENZIONE.md)

La produzione è **https://ipagell.website**: Worker Cloudflare `ipagell` e D1 `ipagell-live` (binding `DB`, giurisdizione UE), configurati in `wrangler.jsonc`. La storia dei rilasci e i dettagli dell'hosting non sono in questa repository.

### Pubblicare un aggiornamento

```bash
npx wrangler login
npm run release:prepare
npm run deploy:cloudflare
```

`deploy:cloudflare` controlla che il checkout sia `main` pulita e allineata a `origin/main`, compila con `IPAGELL_DEPLOY_TARGET=cloudflare`, verifica che la config generata in `dist/server/wrangler.json` sia quella di produzione (Worker `ipagell`, D1 `ipagell-live`), esegue un dry run, applica le migrazioni approvate (vedi sotto) e pubblica il Worker con quella config. `wrangler.jsonc` dalla radice non si usa per il deploy: la sua `main` punta all'entry del binding locale. Lo staging si pubblica con `CLOUDFLARE_ENV=staging npm run build:cloudflare` seguito da `npx wrangler deploy -c dist/server/wrangler.json --var GOOGLE_REDIRECT_URI:<indirizzo di ritorno dello staging>`, senza il passo di migrazione di produzione. Una migrazione applicata non si annulla con un rollback del codice. Richiede Node 22.23.4+ / 24.22.1+ / 26.12.1+.

**Si pubblica solo da `main`.** `deploy:cloudflare` si ferma se il ramo non è `main` o se `HEAD` non coincide con `origin/main`.

#### Blocco delle migrazioni

Lo script si ferma, senza applicare né pubblicare nulla, se:

- nel checkout ci sono modifiche o file non tracciati;
- `drizzle/` non coincide con il commit (file in più, anche ignorati da Git, o file modificati);
- non riesce a leggere dal D1 le migrazioni già applicate (sola lettura di `d1_migrations`);
- il D1 ha migrazioni che mancano nel checkout, oppure ne manca una più vecchia dell'ultima applicata;
- c'è una migrazione in attesa non approvata per nome, o un'approvazione che non corrisponde a una migrazione in attesa.

Il controllo su `drizzle/` e sul D1 è ripetuto subito prima di applicare. `IPAGELL_DEPLOY_ANY_BRANCH=1` salta solo i controlli su ramo e checkout, mai quelli su `drizzle/` e sulle migrazioni. Se nessuna migrazione è in attesa, `migrations apply` non viene eseguito.

Per approvare: prima backup, prova di ripristino su un D1 separato e verifica su staging; poi il nome esatto del file (più nomi separati da virgola):

```bash
IPAGELL_APPROVE_MIGRATIONS="0010_esempio.sql" npm run deploy:cloudflare
```

Lo script non verifica che backup, ripristino e staging siano stati fatti: l'approvazione resta una responsabilità del proprietario. Se la migrazione riesce ma la pubblicazione fallisce, ripetere il comando senza la variabile.

### Accesso con Google: configurazione

Il pulsante resta nascosto finché il Worker non ha tre valori: `GOOGLE_REDIRECT_URI` (produzione in `wrangler.jsonc`; staging passato al deploy con `--var`) e i due secret `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. Serve anche lo schema 0007+0008.

1. Google Cloud Console → nuovo progetto → **Google Auth Platform**: branding (nome iPagell, email di supporto, home `https://ipagell.website`, privacy `https://ipagell.website/legale`), dominio autorizzato `ipagell.website`, pubblico «Esterno», scope solo `openid`. Finché l'app è in «Test», solo gli utenti di test aggiunti possono accedere.
2. **Client** → tipo «Applicazione web». URI di reindirizzamento autorizzati, esatti:
   - `https://ipagell.website/api/auth/oauth/google/callback`
   - `https://<host di staging>/api/auth/oauth/google/callback`
   - facoltativo per lo sviluppo: `http://localhost:5173/api/auth/oauth/google/callback`
3. Inserire i valori senza scriverli in file del repository:
   ```bash
   npx wrangler secret put GOOGLE_CLIENT_ID --env staging
   npx wrangler secret put GOOGLE_CLIENT_SECRET --env staging
   ```
   Per la produzione gli stessi comandi senza `--env staging`. In locale, un file `.dev.vars` (ignorato da Git) con le tre variabili e il redirect `localhost`.
4. Verifica: `GET /api/auth/providers` deve rispondere `{"google":true}` solo sull'host del redirect. Su `www` il pulsante non compare (www reindirizza comunque all'apex).

L'accesso Google non usa scrypt, quindi rientra nel limite CPU del piano Workers Free; registrazione e accesso con password no.

### Backup e ripristino del D1 di produzione

Il JSON di backup scaricato dagli utenti non sostituisce un backup operativo del database. Procedura manuale, da ripetere almeno una volta al mese e prima di ogni migrazione:

```bash
npx wrangler d1 export ipagell-live --remote --output <cartella protetta>/ipagell-live-AAAA-MM-GG.sql
```

- Il file contiene i dati degli utenti: conservalo fuori dal repository e fuori da cartelle sincronizzate (iCloud, Dropbox), cifrato o su un supporto controllato.
- Ripristino di prova: importa il dump in un D1 separato e di prova (mai in `ipagell-live`), poi confronta i conteggi delle tabelle. Registra data ed esito.

## Indicizzazione e landing pubblica

Le landing `/`, `/de`, `/fr`, `/en` e le rispettive utility pubbliche per il calcolo della media sono destinate all'indicizzazione, ciascuna con canonical, titolo, descrizione e anteprime social localizzati. La sitemap pubblica contiene questi otto URL. `robots.txt` lascia consultabili `/app` e `/offline.html`, così i motori possono leggere i rispettivi `noindex, nofollow`; le API restano escluse. I titoli e le descrizioni SEO sono distinti dall’H1 e dal lead visivo nei quattro cataloghi; gli otto URL e le alternates restano invariati. Le landing dichiarano dati strutturati coerenti con il testo visibile: non aggiungere prezzi, valutazioni o recensioni senza un'offerta e prove reali.

Prima di pubblicare modifiche alla landing, verificare i metadati nel bundle, la sitemap, `robots.txt`, i redirect degli alias con query string e la corrispondenza dei dati strutturati con i contenuti visibili. Controllare la resa desktop e mobile e assicurarsi che il link GitHub punti al repository pubblico corretto.

## Quando modifichi il codice (flusso attuale, Cloudflare)

1. Crea un ramo dal `main` aggiornato e modifica il progetto.
2. Da un clone pulito esegui `npm run install:ci`. Per l'anteprima usa `npm run dev`; inizializza il database locale come indicato in [Manutenzione](MANUTENZIONE.md).
3. Esegui `npm run release:prepare`: controlla codice, tipi, test, documentazione e genera la build.
4. Salva le modifiche con un commit, invia il ramo su GitHub e apri una pull request. Il workflow **Controlli iPagell** esegue gli stessi controlli; puoi avviarlo anche da GitHub → Actions → Controlli iPagell → Run workflow. Unisci quando è verde.
5. Pubblica solo da `main` allineato a `origin/main`, con working tree pulito (`git status` vuoto per i file del rilascio), seguendo la sezione «Pubblicare un aggiornamento». Dopo il rilascio verifica https://ipagell.website (homepage, `/app`, `/api/account` senza sessione → 401).

Il deploy non viene eseguito dalla CI: va lanciato a mano dal Mac con il login Wrangler dell'account del proprietario.
