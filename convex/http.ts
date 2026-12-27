import { httpRouter } from "convex/server";
import { ConvexError } from "convex/values";
import { registerStaticRoutes } from "@convex-dev/static-hosting";
import { components, internal } from "./_generated/api";
import { env, httpAction } from "./_generated/server";
import { MAX_FILE_BYTES, MAX_FILES_PER_DOCUMENT, MAX_PERSON_BYTES } from "../shared/limits";
import { sniff } from "../shared/sniff";
import type { Id } from "./_generated/dataModel";

const http = httpRouter();
// Access comes from the sign-in token the website sends, not cookies, so other sites gain nothing from this header.
const headers = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
const say = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers });

http.route({ path: "/upload", method: "OPTIONS", handler: httpAction(async () => new Response(null, { status: 204, headers: { ...headers, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Authorization", "Access-Control-Max-Age": "86400" } })) });
http.route({
  path: "/upload",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    if (env.ALLOW_UPLOADS !== "yes") return say(403, { error: "Uploads are switched off." });
    const userId: Id<"users"> | null = await ctx.runQuery(internal.users.current, {});
    if (!userId) return say(401, { error: "Please sign in again. Your earlier work is still here." });
    if (Number(req.headers.get("Content-Length") ?? 0) > MAX_PERSON_BYTES + 100_000) return say(413, { error: "That's too much at once. The limits are 5 MB for each file and 10 MB in total." });
    let form: FormData;
    try { form = await req.formData(); } catch { return say(400, { error: "The upload was cut off. Please try again." }); }
    const itemId = String(form.get("itemId") ?? ""), files = form.getAll("files").filter((f): f is File => typeof f !== "string");
    if (!files.length) return say(400, { error: "Choose a file first." });
    if (files.length > MAX_FILES_PER_DOCUMENT) return say(400, { error: `Choose up to ${MAX_FILES_PER_DOCUMENT} files for one document.` });
    // Everything is checked before anything is stored.
    for (const f of files) {
      const name = f.name.slice(0, 80);
      if (f.size === 0) return say(415, { error: `“${name}” is empty. Choose another file.` });
      if (f.size > MAX_FILE_BYTES) return say(413, { error: `“${name}” is larger than 5 MB, which is the limit for one file.` });
      if (!sniff(new Uint8Array(await f.arrayBuffer()))) return say(415, { error: `“${name}” isn't a file we can read. Use a PDF, photo (JPG, PNG or HEIC), Word (.docx) or text file.` });
    }
    const problem = await ctx.runQuery(internal.documents.uploadProblem, { userId, itemId, bytes: files.reduce((t, f) => t + f.size, 0) });
    if (problem) return say(/limit for|limit of \d+ uploads/.test(problem) ? 429 : 400, { error: problem });
    const stored = [];
    try {
      for (const f of files) stored.push({ storageId: await ctx.storage.store(new Blob([await f.arrayBuffer()])), name: f.name.slice(0, 120), size: f.size });
      return say(200, { id: await ctx.runMutation(internal.documents.begin, { userId, itemId, files: stored }) });
    } catch (e) {
      for (const s of stored) await ctx.storage.delete(s.storageId);
      return say(400, { error: e instanceof ConvexError ? String(e.data) : "We couldn't save that. Please try again." });
    }
  }),
});
// Everything else is the website itself.
registerStaticRoutes(http, components.staticHosting);
export default http;
