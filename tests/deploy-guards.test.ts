import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { checkMigrations, parseAppliedMigrations } from "../scripts/deploy-guards.mjs";

const script = fileURLToPath(new URL("../scripts/deploy-cloudflare.mjs", import.meta.url));
const A = "0000_a.sql";
const B = "0001_b.sql";
const C = "0002_c.sql";

test("pending migrations need an approval that matches by name", () => {
  assert.deepEqual(checkMigrations({ local: [A, B], applied: [A, B] }), { pending: [], problems: [] });
  assert.deepEqual(checkMigrations({ local: [A, B], applied: [A], approval: ` ${B} ` }), { pending: [B], problems: [] });
  assert.match(checkMigrations({ local: [A, B], applied: [A] }).problems.join(), /non approvate: 0001_b\.sql/);
  assert.match(checkMigrations({ local: [A, B, C], applied: [A], approval: B }).problems.join(), /non approvate: 0002_c\.sql/);
  assert.match(checkMigrations({ local: [A], applied: [A], approval: B }).problems.join(), /ma non in attesa: 0001_b\.sql/);
});

test("a checkout behind the database or an out-of-order migration is refused even if approved", () => {
  assert.match(checkMigrations({ local: [A], applied: [A, B] }).problems.join(), /mancano in questa copia: 0001_b\.sql/);
  assert.match(checkMigrations({ local: [A, B, C], applied: [A, C], approval: B }).problems.join(), /più vecchie/);
});

test("unexpected Wrangler output is refused", () => {
  assert.deepEqual(parseAppliedMigrations(JSON.stringify([{ success: true, results: [{ name: A }] }])), [A]);
  for (const output of ["", "errore", "{}", "[]", '[{"success":false,"results":[]}]', '[{"success":true}]', '[{"success":true,"results":[{}]}]']) {
    assert.throws(() => parseAppliedMigrations(output), Error, output);
  }
});

// Cartella sintetica con un finto Wrangler: lo script reale non può raggiungere Cloudflare.
function sandbox(t: TestContext, options: { local?: string[]; ignore?: string; buildCreates?: string } = {}) {
  const base = mkdtempSync(path.join(tmpdir(), "ipagell-deploy-guards-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const cwd = path.join(base, "work");
  const log = path.join(base, "wrangler.log");
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(env)) if (/^(GIT_|IPAGELL_|CLOUDFLARE_|CF_)/.test(key)) delete env[key];
  const write = (file: string, content: string) => {
    mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    writeFileSync(path.join(cwd, file), content);
  };
  const git = (...args: string[]) => {
    const result = spawnSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd, env, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  };
  mkdirSync(cwd);
  write(".gitignore", `/node_modules/\n/dist/\n/.wrangler/\n${options.ignore ?? ""}\n`);
  for (const name of options.local ?? [A, B]) write(`drizzle/${name}`, "SELECT 1;");
  write("wrangler.jsonc", "{}");
  const productionId = /PRODUCTION_D1_ID = "([^"]+)"/.exec(readFileSync(script, "utf8"))![1];
  write("dist/server/wrangler.json", JSON.stringify({ name: "ipagell", d1_databases: [{ binding: "DB", database_id: productionId }] }));
  write("scripts/build-cloudflare.mjs", options.buildCreates
    ? `import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(options.buildCreates)}, "SELECT 1;");` : "");
  write("node_modules/wrangler/bin/wrangler.js", `
    const { appendFileSync } = require("node:fs");
    const args = process.argv.slice(2);
    appendFileSync(${JSON.stringify(log)}, args.join(" ") + "\\n");
    if (args[1] === "execute") {
      if (process.env.FAKE_FAIL) process.exit(1);
      console.log(JSON.stringify([{ success: true, results: JSON.parse(process.env.FAKE_APPLIED).map((name) => ({ name })) }]));
    }`);
  git("init", "-q", "-b", "main");
  git("add", ".");
  git("commit", "-q", "-m", "test");
  git("init", "-q", "--bare", path.join(base, "origin.git"));
  git("remote", "add", "origin", path.join(base, "origin.git"));
  git("push", "-q", "origin", "main");
  return {
    write,
    run(applied: string[], extra: Record<string, string> = {}) {
      const result = spawnSync(process.execPath, [script], { cwd, env: { ...env, FAKE_APPLIED: JSON.stringify(applied), ...extra }, encoding: "utf8" });
      let calls = "";
      try { calls = readFileSync(log, "utf8"); } catch { /* Wrangler mai chiamato */ }
      return {
        status: result.status,
        stderr: result.stderr,
        applies: /d1 migrations apply/.test(calls),
        publishes: calls.split("\n").some((line) => line.startsWith("deploy") && !line.includes("--dry-run")),
      };
    },
  };
}

function assertStopped(result: ReturnType<ReturnType<typeof sandbox>["run"]>, reason: RegExp) {
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, reason);
  assert.equal(result.applies, false);
  assert.equal(result.publishes, false);
}

test("deploy without pending migrations publishes and never runs apply", (t) => {
  const result = sandbox(t).run([A, B]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.applies, false);
  assert.equal(result.publishes, true);
});

test("deploy applies a pending migration only with its approval", (t) => {
  assertStopped(sandbox(t).run([A]), /non approvate: 0001_b\.sql/);
  const result = sandbox(t).run([A], { IPAGELL_APPROVE_MIGRATIONS: B });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.applies, true);
  assert.equal(result.publishes, true);
});

test("deploy stops on untracked files anywhere", (t) => {
  const box = sandbox(t);
  box.write("components/copia 2.tsx", "");
  assertStopped(box.run([A, B]), /file non tracciati/);
});

test("stray, ignored or edited migrations stop the deploy even with the emergency override", (t) => {
  const emergency = { IPAGELL_DEPLOY_ANY_BRANCH: "1", IPAGELL_APPROVE_MIGRATIONS: "0001_b 2.sql" };
  const stray = sandbox(t);
  stray.write("drizzle/0001_b 2.sql", "SELECT 1;");
  assertStopped(stray.run([A, B], emergency), /non coincide con il commit/);
  const ignored = sandbox(t, { ignore: "* 2.sql" });
  ignored.write("drizzle/0001_b 2.sql", "SELECT 1;");
  assertStopped(ignored.run([A, B], emergency), /non coincide con il commit/);
  const edited = sandbox(t);
  edited.write(`drizzle/${B}`, "SELECT 2;");
  assertStopped(edited.run([A], { IPAGELL_DEPLOY_ANY_BRANCH: "1", IPAGELL_APPROVE_MIGRATIONS: B }), /non coincide con il commit/);
});

test("a migration that appears during the build stops the deploy", (t) => {
  assertStopped(sandbox(t, { buildCreates: "drizzle/0001_b 2.sql" }).run([A, B]), /non coincide con il commit/);
});

test("deploy stops when the applied migrations cannot be read", (t) => {
  assertStopped(sandbox(t).run([A, B], { FAKE_FAIL: "1" }), /impossibile leggere/);
});
