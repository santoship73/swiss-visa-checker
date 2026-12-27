// Looks through every file of the public website for keys, private settings, personal details or documents.
// Usage: node --env-file=.env.local tests/live/public-check.mjs [folder]      It never prints a key, only where one was found.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { join } from "node:path";
const dir = process.argv[2] ?? "dist-sample", files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
const convex = (...a) => execFileSync("npx", ["convex", "env", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const settings = convex("list").split("\n").map((l) => l.split("=")[0].trim()).filter((k) => /^[A-Z][A-Z0-9_]+$/.test(k)).map((k) => [k, convex("get", k)]);
if (!settings.length) throw new Error("Couldn't read the server's settings, so this check would miss them.");
const local = readFileSync(".env.local", "utf8").split("\n").filter((l) => /^\w+=/.test(l)).map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).replace(/\s+#.*/, "").replace(/^["']|["']$/g, "")]);
const look = [
  ...[...settings, ...local].flatMap(([k, v]) => [[`setting name ${k}`, k], ...(v.length > 5 ? [[`value of ${k}`, v]] : [])]),
  ["Google key", /AIza[\w-]{30}|GOCSPX-[\w-]+|\d{6,}-\w+\.apps\.googleusercontent\.com/], ["Convex key", /(?:dev|prod|preview|project):[\w-]+\|[\w=+/]{10,}/], ["other key", /\bsk-[\w-]{16,}|gh[pousr]_\w{20,}|AKIA[A-Z0-9]{16}|-----BEGIN|eyJ[\w-]{20,}\.[\w-]{10,}/],
  ["email address", /[\w.+-]+@[\w-]+\.[a-z]{2,}/i], ["this Mac's folder or user name", homedir()], ["this Mac's user name", userInfo().username], ["back-end address", /[\w-]+\.convex\.(cloud|site)/], ["sign-in or upload code", /startSignInWithGoogle|refreshSession|\/upload\b|deleteAccount|type:"file"/],
];
let bad = 0; const kinds = {};
for (const f of files) {
  const raw = readFileSync(f), ext = f.split(".").pop(); kinds[ext] = (kinds[ext] ?? 0) + 1; const text = raw.toString("latin1");
  if (!["html", "js", "css", "svg", "woff2"].includes(ext)) { bad++; console.log(`FOUND  unexpected kind of file: ${f}`); }
  if (ext !== "woff2") for (const [name, x] of look) if (typeof x === "string" ? text.includes(x) : x.test(text)) { bad++; console.log(`FOUND  ${name} in ${f}`); }
}
console.log(`Server settings searched for: ${settings.map(([k]) => k).join(", ")}`); console.log(`${files.length} files checked: ${Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(", ")}. ${look.length} things looked for.`); console.log(bad ? `${bad} problems` : "Nothing private found"); process.exit(bad ? 1 : 0);
