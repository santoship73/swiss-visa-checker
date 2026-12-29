// The text corrector: collects every piece of text people can see in the app, and flags spelling and wording problems.
//   npm run text          show problems, change nothing
//   npm run text:fix      also correct the safe ones (typing slips and house wording) in the files
//   npm run text -- --all list every piece of text, for a read-through
// Spelling uses the Mac's own British English checker, so nothing is uploaded. The rules are in RULES below.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseSync } from "vite";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// Words that are right here but not in the dictionary: names, places and file types.
const KNOWN = ["Convex", "Schengen", "HEIC", "PNG", "JPG", "JPEG", "DOCX", "PDF", "Ananya", "Virginia", "VFS", "Google", "UTF", "CSC", "npm", "Cholamandalam", "Manipal", "Bupa", "Sundaram", "Sompo", "Birla", "Niva", "Tata", "Generali", "Zuno"];
// Files whose words aren't shown to people: patterns for reading documents, tests and set-up.
const SKIP = /\.d\.ts$|extract\.ts$|sample\.ts$|sniff\.ts$|names\.ts$|testing\.ts$|schema\.ts$|convex\.config\.ts$|auth.*\.ts$|_generated/;
/** The official checklist's own wording. It is checked, but never changed automatically. */
const OFFICIAL = /shared\/routes\//;

/** find: the problem. to: the safe correction, if there is one. */
export const RULES = [
  { why: "word typed twice", find: /\b([A-Za-z]+) \1\b/gi, to: "$1", unless: /\b(that that|had had)\b/i },
  { why: "extra space", find: /(\S) {2,}(?=\S)/g, to: "$1 " },
  { why: "space before punctuation", find: /(\w) +([,.!?;:])(?=\s|$)/g, to: "$1$2" },
  { why: "use one … character", find: /\.\.\./g, to: "…" },
  { why: 'we say "sign in"', find: /\blog ?in\b(?! for)/gi, unless: /VFS or government login/i },
  { why: 'we say "sign out"', find: /\blog ?out\b/gi, to: "sign out" },
  { why: 'we say "email"', find: /\be-mail/g, to: "email" },
  ...[["do not", "don't"], ["does not", "doesn't"], ["cannot", "can't"], ["can not", "can't"], ["is not", "isn't"], ["are not", "aren't"], ["will not", "won't"], ["did not", "didn't"], ["could not", "couldn't"], ["was not", "wasn't"], ["we will", "we'll"], ["you will", "you'll"]].map(([a, b]) => ({ why: "use the short form, like the rest of the app", find: new RegExp(`\\b${a}\\b`, "g"), to: b })),
  ...[["color", "colour"], ["organize", "organise"], ["recognize", "recognise"], ["canceled", "cancelled"], ["traveler", "traveller"], ["traveling", "travelling"], ["center", "centre"], ["license", "licence"], ["favorite", "favourite"], ["catalog", "catalogue"]].map(([a, b]) => ({ why: "British spelling", find: new RegExp(`\\b${a}(?=(s|d|r)?\\b)`, "g"), to: b })),
  { why: "sounds like a promise of a visa", find: /\b(guarantee\w*|(?:visa|application) (?:will be|is|has been) approved|you(?:'ll| will) get (?:a|your|the) visa|100%)/gi, unless: /\b(doesn't|does not|don't|never) (mean|promise)|nobody can promise/i },
  { why: "computer word, use plain words", find: /\b(invalid|authenticat\w+|OAuth|payload|null|undefined|backend|timeout|session expired|parse[ds]?|HTTP|JSON|OCR|server error)\b/gi },
  { why: "words that sound like blame", find: /\b(you failed|you forgot|your fault|you must have|illegal file)\b/gi },
  { why: "phones don't click", find: /\bclick\w*/gi },
  { why: "unclear link words", find: /\b(click here|read more)\b/gi },
  { why: "calmer without !", find: /\w!(?=\s|$)/g },
  { why: "dash that makes a long sentence, use two", find: / [–—] /g },
];
const LONG = 28;

const walk = (n, f, up = []) => { if (!n || typeof n !== "object") return; if (Array.isArray(n)) { for (const x of n) walk(x, f, up); return; } if (typeof n.type === "string") { if (f(n, up) === false) return; up = [n, ...up]; } for (const k in n) if (k !== "loc" && n[k] && typeof n[k] === "object") walk(n[k], f, up); };
const SPOKEN = new Set(["aria-label", "alt", "title", "placeholder", "label"]), INLINE = new Set(["a", "b", "strong", "em", "i", "span", "br"]);
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
const isText = (s) => /[A-Za-z]{2}/.test(s) && !/^(https?:|#\/|\/|\.|[a-z0-9-]+$)|=>|[{};]\s*$|^[A-Z0-9_]+$/.test(s.trim());
const sentence = (s) => isText(s) && (/^\W*[A-Z].* /.test(s) || /[a-z]{2,} .*[a-z]{2,}/.test(s));

/** Every piece of text in one file: { text, start, line }. Changing values are shown as [ ]. */
export function textIn(name, code) {
  const out = [], lineOf = (i) => code.slice(0, i).split("\n").length, add = (text, start) => { const t = decode(text).replace(/\s*\n\s*/g, " ").trim(); if (t && isText(t)) out.push({ text: t, start, line: lineOf(start) }); };
  if (name.endsWith(".html")) {
    const clean = code.replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>/g, (m) => " ".repeat(m.length));
    for (const m of clean.matchAll(/<(title|h\d|p|li|dt|dd|footer|header)\b[^>]*>([\s\S]*?)(?=<\/\1>|<(?:p|li|nav|ul|ol)\b)/g)) add(m[2].replace(/<[^>]+>/g, "").replace(/ {2,}/g, " "), m.index + m[0].length - m[2].length);
    for (const m of clean.matchAll(/(?:content|alt|aria-label)="([^"]*)"/g)) if (sentence(m[1])) add(m[1], m.index);
    return out;
  }
  const { program, errors } = parseSync(name, code, { lang: name.endsWith("x") ? "tsx" : "ts" }); if (errors.length) throw new Error(`Couldn't read ${name}`);
  const tag = (n) => n.openingElement?.name?.name ?? "";
  // One run of words, joined across bold text and links, so a sentence is read whole.
  const flow = (kids) => { let run = "", at = -1; const end = () => { if (run.replace(/\[ \]/g, "").trim()) add(run, at); run = ""; at = -1; };
    const put = (k) => { if (k.type === "JSXText") { if (at < 0 && k.value.trim()) at = k.start + k.value.search(/\S/); run += k.value.includes("\n") && !k.value.trim() ? "" : k.value.replace(/\s*\n\s*/g, " "); }
      else if (k.type === "JSXExpressionContainer") { if (k.expression.type === "Literal" && typeof k.expression.value === "string") { if (at < 0) at = k.start; run += k.expression.value; } else if (k.expression.type !== "JSXEmptyExpression") run += "[ ]"; }
      else if (k.type === "JSXElement" && INLINE.has(tag(k))) { if (tag(k) === "br") end(); else k.children.forEach(put); } else end(); };
    kids.forEach(put); end(); };
  walk(program, (n, up) => {
    if (n.type.startsWith("TS") && !/^TS(As|Satisfies|NonNull)/.test(n.type) || n.type === "ImportDeclaration") return false;
    const p = up[0];
    if ((n.type === "JSXElement" || n.type === "JSXFragment") && !(n.type === "JSXElement" && INLINE.has(tag(n)) && p?.type === "JSXElement")) flow(n.type === "JSXFragment" ? [...n.children] : n.children);
    if (n.type === "JSXAttribute") { const k = n.name.name; if (!SPOKEN.has(k) && n.value?.type === "Literal") return false; if (["className", "href", "key", "id", "style", "src", "type"].includes(k)) return false; if (n.value?.type === "Literal") add(String(n.value.value), n.value.start); }
    const inNew = up.find((x) => x.type === "NewExpression")?.callee?.name; if (inNew === "Error" || inNew === "RegExp") return;
    if (n.directive || p?.type === "ExpressionStatement") return;
    if (p?.type === "BinaryExpression" && /^[!=]==?$/.test(p.operator)) return;
    if (p?.type === "CallExpression" && ["querySelector", "querySelectorAll", "matchMedia", "getItem", "setItem", "addEventListener", "index"].includes(p.callee.property?.name ?? p.callee.name)) return;
    if (n.type === "Literal" && typeof n.value === "string" && p?.type !== "JSXAttribute" && !(p?.type === "Property" && p.key === n)) { const shown = up.some((x) => x.type === "JSXExpressionContainer") && /^[A-Z]/.test(n.value); if (sentence(n.value) || shown || p?.type === "Property" && ["text", "title", "label", "button", "group"].includes(p.key.name)) if (!(p?.type === "JSXExpressionContainer")) add(n.value, n.start); }
    if (n.type === "TemplateLiteral" && p?.type !== "TaggedTemplateExpression") { const t = n.quasis.map((q) => q.value.cooked).join("[ ]"); if (sentence(t.replace(/\[ \]/g, ""))) add(t, n.start); }
  });
  return out;
}

const files = () => [...["src", "shared", "shared/checker", "shared/routes", "convex", "convex/reader", "agent"].flatMap((d) => readdirSync(join(ROOT, d)).filter((f) => /\.tsx?$/.test(f)).map((f) => join(d, f))), "index.html", "privacy.html", "terms.html"].filter((f) => !SKIP.test(f));

/** Words the Mac's British dictionary doesn't know, with its best suggestion. */
export function misspelt(words) {
  if (process.platform !== "darwin") return null;
  const js = `ObjC.import('AppKit'); function run(a) { const c = $.NSSpellChecker.sharedSpellChecker; c.automaticallyIdentifiesLanguages = false; return JSON.stringify(JSON.parse(a[0]).filter((w) => c.checkSpellingOfStringStartingAtLanguageWrapInSpellDocumentWithTagWordCount(w, 0, 'en_GB', false, 0, null).length > 0).map((w) => { const g = ObjC.deepUnwrap(c.guessesForWordRangeInStringLanguageInSpellDocumentWithTag($.NSMakeRange(0, w.length), w, 'en_GB', 0)) || []; return [w, g[0] || '']; })); }`;
  return new Map(JSON.parse(execFileSync("osascript", ["-l", "JavaScript", "-e", js, JSON.stringify(words)], { encoding: "utf8", timeout: 60000 })));
}
const wordsOf = (t) => t.replace(/https?:\S+|\S+@\S+|%\w+%|\S+\.(com|site|ch|pdf|html)\b/g, " ").match(/[A-Za-z][A-Za-z'’]*[A-Za-z]/g) ?? [];

/** All problems in a list of texts. */
export function problems(texts) {
  const found = [], words = [...new Set(texts.flatMap((t) => wordsOf(t.text)))].filter((w) => !KNOWN.includes(w.replace(/['’]s$/, ""))), bad = misspelt(words);
  for (const t of texts) {
    const plain = t.text.replace(/\[ \]/g, "0");
    for (const r of RULES) for (const m of t.text.matchAll(r.find)) if (!r.unless?.test(t.text)) found.push({ ...t, why: r.why, bad: m[0], good: r.to === undefined ? "" : m[0].replace(new RegExp(r.find.source, r.find.flags.replace("g", "")), r.to) || r.to, safe: r.to !== undefined });
    for (const w of new Set(wordsOf(t.text))) if (bad?.has(w)) found.push({ ...t, why: "spelling", bad: w, good: bad.get(w), safe: false });
    for (const s of plain.split(/(?<=[.!?])\s+/)) { const n = s.split(/\s+/).length; if (n > LONG) found.push({ ...t, why: `long sentence, ${n} words`, bad: s.slice(0, 60) + "…", good: "", safe: false }); }
  }
  return { found, spelling: bad !== null };
}

/** Puts the safe corrections into one file's code. Only touches the exact words, inside that piece of text. */
export function correct(code, found) {
  const left = [];
  for (const p of [...found].sort((a, b) => b.start - a.start)) {
    const end = code.indexOf(p.text.slice(-12), p.start), to = end < 0 ? p.start + p.text.length + 40 : end + 12, part = code.slice(p.start, to), i = part.indexOf(p.bad);
    if (!p.safe || i < 0 || part.indexOf(p.bad, i + 1) >= 0) { left.push(p); continue; }
    // A ' inside '…' would end the text early, so that one is left for a person.
    if (p.good.includes("'") && code[p.start] === "'") { left.push(p); continue; }
    code = code.slice(0, p.start + i) + p.good + code.slice(p.start + i + p.bad.length);
  }
  return { code, left };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const fix = process.argv.includes("--fix"), all = process.argv.includes("--all"), list = files().flatMap((f) => textIn(f, readFileSync(join(ROOT, f), "utf8")).map((t) => ({ ...t, file: relative(ROOT, join(ROOT, f)) })));
  if (all) for (const t of list) console.log(`${t.file}:${t.line}  ${t.text}`);
  let { found, spelling } = problems(list), fixed = 0;
  if (fix) { const rest = []; for (const f of new Set(found.map((p) => p.file))) { const mine = found.filter((p) => p.file === f); if (OFFICIAL.test(f)) { rest.push(...mine); continue; } const before = readFileSync(join(ROOT, f), "utf8"), r = correct(before, mine); if (r.code !== before) { textIn(f, r.code); writeFileSync(join(ROOT, f), r.code); } fixed += mine.length - r.left.length; rest.push(...r.left); } found = rest; }
  for (const p of found) console.log(`${p.file}:${p.line}  ${p.why}: "${p.bad}"${p.good ? ` → "${p.good}"` : ""}${OFFICIAL.test(p.file) ? "  (official wording, check before changing)" : ""}\n    ${p.text.slice(0, 160)}`);
  console.log(`\nRead ${list.length} pieces of text in ${new Set(list.map((t) => t.file)).size} files. ${fix ? `Corrected ${fixed}. ` : ""}${found.length ? `${found.length} to look at.` : "No problems found."}${spelling ? "" : " Spelling wasn't checked: that needs a Mac."}`);
  process.exit(found.length ? 1 : 0);
}
