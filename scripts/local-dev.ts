import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const root = process.cwd();
const port = Number(process.env.LOCAL_PG_PORT || 5433);
const databaseUrl = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?schema=public&pgbouncer=true&connection_limit=1`;
const envPath = resolve(root, ".env");
let envText = "";
try { envText = await readFile(envPath, "utf8"); } catch { /* create below */ }
const additions: string[] = [];
if (!/^\s*DATABASE_URL\s*=/m.test(envText)) additions.push(`DATABASE_URL="${databaseUrl}"`);
if (!/^\s*SESSION_SECRET\s*=/m.test(envText)) additions.push(`SESSION_SECRET="${randomBytes(32).toString("base64url")}"`);
if (additions.length) {
  await appendFile(envPath, `${envText && !envText.endsWith("\n") ? "\n" : ""}${additions.join("\n")}\n`, "utf8");
  envText += `${additions.join("\n")}\n`;
}
const readEnv = (key: string, fallback: string) => envText.match(new RegExp(`^\\s*${key}\\s*=\\s*["']?([^\\r\\n"']+)`, "m"))?.[1] ?? fallback;
const secret = readEnv("SESSION_SECRET", randomBytes(32).toString("base64url"));
if (secret.length < 32) throw new Error(".env dagi SESSION_SECRET 32 belgidan kam. Uni almashtiring.");

const dataDir = resolve(root, "data", "local-postgres");
await mkdir(dataDir, { recursive: true });
const db = await PGlite.create(dataDir);
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 10 });
await server.start();
const env = { ...process.env, DATABASE_URL: databaseUrl, SESSION_SECRET: secret, NEXT_TEST_WASM_DIR: resolve(root, "node_modules/@next/swc-wasm-nodejs") };

function runNode(args: string[]) {
  return new Promise<number>((resolveCode, reject) => {
    const child = spawn(process.execPath, args, { cwd: root, env, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", code => resolveCode(code ?? 1));
  });
}

let web: ReturnType<typeof spawn> | undefined;
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  web?.kill("SIGTERM");
  await server.stop();
  await db.close();
}
process.on("SIGINT", () => void stop().finally(() => process.exit(0)));
process.on("SIGTERM", () => void stop().finally(() => process.exit(0)));

try {
  const migrateCode = await runNode([resolve(root, "node_modules/prisma/build/index.js"), "migrate", "deploy"]);
  if (migrateCode !== 0) throw new Error("Lokal DB migratsiyasi muvaffaqiyatsiz.");
  const seedCode = await runNode(["--experimental-strip-types", resolve(root, "prisma/seed.ts")]);
  if (seedCode !== 0) throw new Error("Boshlang‘ich zallarni yaratib bo‘lmadi.");
  console.log("Lokal baza tayyor. Ilova http://localhost:3000 manzilida ishga tushmoqda.");
  web = spawn(process.execPath, [resolve(root, "node_modules/next/dist/bin/next"), "dev"], { cwd: root, env, stdio: "inherit" });
  await new Promise<void>((resolveDone, reject) => {
    web!.once("error", reject);
    web!.once("exit", code => code === 0 ? resolveDone() : reject(new Error(`Next.js ${code} kodi bilan to‘xtadi.`)));
  });
} finally {
  await stop();
}
