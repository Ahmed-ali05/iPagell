// Regole pure del blocco migrazioni, separate per poterle provare senza Cloudflare.

// Output di `wrangler d1 execute --json`: se non è esattamente come atteso, ci si ferma.
export function parseAppliedMigrations(stdout) {
  const data = JSON.parse(stdout);
  if (!Array.isArray(data) || data.length !== 1 || data[0]?.success !== true || !Array.isArray(data[0].results)) {
    throw new Error("risposta di Wrangler non riconosciuta");
  }
  return data[0].results.map((row) => {
    if (typeof row?.name !== "string" || !row.name) throw new Error("nome di migrazione non valido");
    return row.name;
  });
}

// `approval` elenca i nomi esatti delle migrazioni in attesa, separati da virgola.
export function checkMigrations({ local, applied, approval = "" }) {
  const files = [...local].sort();
  const approved = [...new Set(approval.split(",").map((name) => name.trim()).filter(Boolean))].sort();
  const pending = files.filter((name) => !applied.includes(name));
  const problems = [];

  const unknown = applied.filter((name) => !files.includes(name));
  if (unknown.length) {
    problems.push(`il database ha migrazioni che mancano in questa copia: ${unknown.join(", ")}`);
  }
  const lastApplied = [...applied].sort().at(-1);
  const outOfOrder = pending.filter((name) => lastApplied !== undefined && name < lastApplied);
  if (outOfOrder.length) {
    problems.push(`migrazioni in attesa più vecchie dell'ultima applicata: ${outOfOrder.join(", ")}`);
  }
  const missing = pending.filter((name) => !approved.includes(name));
  if (missing.length) problems.push(`migrazioni in attesa non approvate: ${missing.join(", ")}`);
  const extra = approved.filter((name) => !pending.includes(name));
  if (extra.length) problems.push(`migrazioni approvate ma non in attesa: ${extra.join(", ")}`);

  return { pending, problems };
}
