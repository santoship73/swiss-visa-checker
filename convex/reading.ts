"use node";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { emptyReading, readDetails } from "../shared/checker/extract";
import { isDated } from "../shared/checker/rules";
import type { Note } from "../shared/checker/types";
import { MIN_CONFIDENCE } from "../shared/limits";
import { items } from "../shared/routes/switzerland-india-tourist";
import { readFile } from "./reader/readFile";

const unsure = (text: string, next: string): Note => ({ level: "unsure", text, next });
const PROBLEMS: Record<string, Note> = {
  locked: unsure("This PDF is locked with a password.", "Upload an unlocked copy. We'll never ask for your password. Opening it and choosing Print, then Save as PDF, usually makes one."),
  damaged: unsure("We couldn't open this file. It may be damaged.", "Open it on your device to check it works, then upload it again or use another copy."),
  unsupported: unsure("We can't read this kind of file.", "Upload a PDF, photo, Word (.docx) or text file."),
  unreadable: unsure("The photo or scan is too blurry, dark or cropped to read.", "Upload a clearer one, taken in good light with every corner showing."),
  "too-long": unsure("This scan has too many pages for us to read.", "Upload only the pages the checklist asks for, up to 20."),
};

export const run = internalAction({
  args: { id: v.id("documents") },
  handler: async (ctx, { id }) => {
    const doc = await ctx.runQuery(internal.documents.forReading, { id });
    if (!doc) return;
    // Errors are never logged with details, because they could hold text from a document.
    try {
      const pages: string[] = [], type = items.find((i) => i.id === doc.itemId)!.type;
      let faintDates = false;
      // The traveller can still type the dates of a paper we can't read. It can never become "good" that way.
      const blurry = () => ctx.runMutation(internal.documents.finish, { id, problem: PROBLEMS.unreadable, readings: isDated(type) ? { dmy: emptyReading() } : undefined });
      for (const f of doc.files) {
        const blob = await ctx.storage.get(f.storageId);
        if (!blob) return;
        const r = await readFile(Buffer.from(await blob.arrayBuffer()));
        if (!r.ok && r.reason === "unreadable") { await blurry(); return; }
        if (!r.ok) { await ctx.runMutation(internal.documents.finish, { id, problem: PROBLEMS[r.reason], discardFiles: true }); return; }
        if (r.confidence !== null && r.confidence < MIN_CONFIDENCE) {
          await blurry();
          return;
        }
        pages.push(...r.pages); faintDates ||= !!r.faintDates;
      }
      if (type === "unlisted") return;
      if (!pages.join("").trim()) { await ctx.runMutation(internal.documents.finish, { id, problem: PROBLEMS.damaged }); return; }
      // The passport's text isn't kept, because the rules only need the details taken from it.
      await ctx.runMutation(internal.documents.finish, { id, readings: readDetails(type, pages, faintDates), text: type === "passport" ? undefined : pages.join("\n").slice(0, 150_000) });
    } catch {
      await ctx.runMutation(internal.documents.finish, { id, problem: unsure("Something went wrong while reading this.", "Try again. If it keeps happening, upload a different copy.") });
    }
  },
});
