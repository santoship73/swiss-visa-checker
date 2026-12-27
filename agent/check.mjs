// Starts the document checker on this Mac. It lets Node read the app's own TypeScript files, so the rules are never copied.
import { registerHooks } from "node:module";
registerHooks({
  resolve(name, from, next) {
    try { return next(name, from); } catch (e) { if (/^\.{1,2}\//.test(name)) return next(name + ".ts", from); throw e; }
  },
});
await import("./check.ts");
