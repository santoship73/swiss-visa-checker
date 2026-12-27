// Makes the test server on this laptop, with uploads and made-up accounts on. Only ever talks to a server on this laptop.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
const extra = process.argv.slice(2), env = { ...process.env, CONVEX_AGENT_MODE: "anonymous" };
const convex = (...a) => spawnSync("npx", ["convex", ...a], { env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
if (existsSync(".env.local") && !/127\.0\.0\.1/.test(readFileSync(".env.local", "utf8"))) { console.log("This folder is already connected to an online server, so nothing was changed."); process.exit(1); }
convex("dev", "--once", ...extra); // makes the server; it can't finish until the settings below exist
if (!existsSync(".env.local") || !/127\.0\.0\.1/.test(readFileSync(".env.local", "utf8"))) { console.log("The server on this laptop wasn't made. Nothing else was changed."); process.exit(1); }
const have = convex("env", "list").stdout;
for (const [k, v] of Object.entries({ AUTH_GOOGLE_CLIENT_ID: "not-set-yet", AUTH_GOOGLE_CLIENT_SECRET: "not-set-yet", ALLOW_UPLOADS: "yes", ALLOW_TEST_ACCOUNTS: "yes", PERSON_DAILY_UPLOADS: "1000", EVERYONE_DAILY_UPLOADS: "100000", MONTHLY_MB: "100000", SITE_URL: "http://localhost:5173" })) if (!new RegExp(`^${k}\\b`, "m").test(have)) { const r = convex("env", "set", k, v); if (r.status) { console.log(`Couldn't save ${k}: ${r.stderr.slice(-300)}`); process.exit(1); } }
const r = convex("dev", "--once", ...extra); console.log(r.status ? r.stderr.slice(-800) : "Ready. Now run: npm run mac:server"); process.exit(r.status ?? 1);
