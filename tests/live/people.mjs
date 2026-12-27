// Signs in made-up people for the live tests, and removes them and their files afterwards.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
export async function run(name, args) {
  const { stdout } = await promisify(execFile)("npx", ["convex", "run", "testing:" + name, JSON.stringify(args)], { maxBuffer: 1e8 });
  return stdout.trim() ? JSON.parse(stdout) : null;
}
const tag = Date.now().toString(36);
let n = 0;
export async function signIn(count, readNotice = true) {
  const names = Array.from({ length: count }, () => `test-${tag}-${++n}`);
  return await run("signInMany", { names, readNotice });
}
export const clean = (userIds) => run("clean", { userIds });
/** Where the website keeps a session in the browser. */
export const storageItems = (p) => { const s = process.env.CONVEX_URL.replace(/[^a-zA-Z0-9]/g, ""); return [["__convexAuthJWT_" + s, p.accessToken], ["__convexAuthRefreshToken_" + s, p.refreshToken]]; };
