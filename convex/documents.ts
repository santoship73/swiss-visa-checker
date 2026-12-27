import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalMutation, internalQuery, mutation } from "./_generated/server";
import { isDate } from "../shared/checker/dates";
import { FIELDS_FOR, isDateField } from "../shared/checker/types";
import { KEEP_MINUTES, MAX_PERSON_BYTES, READ_TIMEOUT_MS } from "../shared/limits";
import { dateDoubt, isDated } from "../shared/checker/rules";
import { items, itemsFor } from "../shared/routes/switzerland-india-tourist";
import { documentsOf, findApplication, ownApplication, recheck, removeDocument } from "./model";
import { fields, note, readings } from "./schema";
import { countUpload, limitReached } from "./usage";

const file = v.object({ storageId: v.id("_storage"), name: v.string(), size: v.number() });

/** Why this upload can't be accepted, or null if it can. A replaced document doesn't count towards the limit. */
export const uploadProblem = internalQuery({
  args: { userId: v.id("users"), itemId: v.string(), bytes: v.number() },
  handler: async (ctx, { userId, itemId, bytes }) => {
    if (!(await ctx.db.get("users", userId))?.readNoticeAt) return "Read “Before you upload” first.";
    const app = await findApplication(ctx, userId);
    if (!app) return "We couldn't find your application. Enter your trip details first.";
    if (!itemsFor(app.workStatus).some((i) => i.id === itemId && i.type !== "unlisted")) return "That document isn't on your list.";
    const used = (await documentsOf(ctx, app)).filter((d) => d.itemId !== itemId).flatMap((d) => d.files).reduce((t, f) => t + f.size, 0);
    if (used + bytes > MAX_PERSON_BYTES) return `This would take you over the limit of 10 MB in total. You have ${Math.max(0, (MAX_PERSON_BYTES - used) / 1024 / 1024).toFixed(1)} MB left.`;
    return await limitReached(ctx, userId, bytes);
  },
});

export const begin = internalMutation({
  args: { userId: v.id("users"), itemId: v.string(), files: v.array(file) },
  handler: async (ctx, { userId, itemId, files }) => {
    const app = await findApplication(ctx, userId);
    if (!app) throw new ConvexError("We couldn't find your application.");
    const all = await documentsOf(ctx, app), used = all.filter((d) => d.itemId !== itemId).flatMap((d) => d.files).reduce((t, f) => t + f.size, 0);
    if (used + files.reduce((t, f) => t + f.size, 0) > MAX_PERSON_BYTES) throw new ConvexError("This would take you over the limit of 10 MB in total.");
    // Checked again here, so several uploads sent at the same moment can't slip past.
    const bytes = files.reduce((t, f) => t + f.size, 0), limit = await limitReached(ctx, userId, bytes);
    if (limit) throw new ConvexError(limit);
    await countUpload(ctx, userId, bytes);
    // A new version replaces the old one, so there is only ever one current result.
    for (const d of all) if (d.itemId === itemId) await removeDocument(ctx, d);
    const deleteAt = Date.now() + (Number(env.KEEP_MINUTES) || KEEP_MINUTES) * 60_000;
    const id = await ctx.db.insert("documents", { applicationId: app._id, itemId, files, status: "checking", corrections: {}, notes: [], deleteAt });
    await ctx.db.patch("applications", app._id, { notApplicable: app.notApplicable.filter((x) => x !== itemId) });
    await recheck(ctx, app);
    await ctx.scheduler.runAfter(0, internal.reading.run, { id });
    await ctx.scheduler.runAfter(READ_TIMEOUT_MS, internal.documents.stop, { id });
    await ctx.scheduler.runAt(deleteAt, internal.documents.expire, { id });
    return id;
  },
});

/** Automatic deletion: the file, the text read from it and its result all go. */
export const expire = internalMutation({
  args: { id: v.id("documents") },
  handler: async (ctx, { id }) => {
    const d = await ctx.db.get("documents", id), app = d && (await ctx.db.get("applications", d.applicationId));
    if (!d) return;
    await removeDocument(ctx, d);
    if (app) await recheck(ctx, app);
  },
});
/** The traveller deletes one document. */
export const remove = mutation({
  args: { id: v.id("documents") },
  handler: async (ctx, { id }) => {
    const app = await ownApplication(ctx), d = await ctx.db.get("documents", id);
    if (!d || d.applicationId !== app._id) throw new ConvexError("We couldn't find that document.");
    await removeDocument(ctx, d);
    await recheck(ctx, app);
  },
});

export const forReading = internalQuery({ args: { id: v.id("documents") }, handler: (ctx, { id }) => ctx.db.get("documents", id) });

/** Saves what was read. Does nothing if the document was deleted or replaced meanwhile, so nothing reappears. */
export const finish = internalMutation({
  args: { id: v.id("documents"), readings: v.optional(readings), text: v.optional(v.string()), problem: v.optional(note), discardFiles: v.optional(v.boolean()) },
  handler: async (ctx, { id, readings, text, problem, discardFiles }) => {
    const d = await ctx.db.get("documents", id);
    if (!d || d.status !== "checking") return;
    if (!readings) {
      if (discardFiles) for (const f of d.files) await ctx.storage.delete(f.storageId);
      await ctx.db.patch("documents", id, { status: "done", result: "unsure", notes: problem ? [problem] : [], ...(discardFiles ? { files: [] } : {}) });
      return;
    }
    if (text) await ctx.db.insert("texts", { documentId: id, text });
    // Nothing to confirm if it isn't the right document, or if a dated paper's dates are clear: the traveller sees what we read and can change it.
    const type = items.find((i) => i.id === d.itemId)!.type, clear = isDated(type) && !dateDoubt(type, readings);
    await ctx.db.patch("documents", id, { readings, status: readings.dmy.typeCheck === "ok" && !clear ? "confirm" : "done" });
    await recheck(ctx, (await ctx.db.get("applications", d.applicationId))!);
  },
});

const SLOW = { level: "unsure" as const, text: "Reading this took too long, so we stopped.", next: "Try again, or upload a smaller or clearer copy." };
export const stop = internalMutation({
  args: { id: v.id("documents") },
  handler: async (ctx, { id }) => {
    const d = await ctx.db.get("documents", id);
    if (d?.status === "checking") await ctx.db.patch("documents", id, { status: "done", result: "unsure", notes: [SLOW] });
  },
});

/** The traveller says the details are right, or corrects them. What we read is kept next to the correction. */
export const confirm = mutation({
  args: { id: v.id("documents"), fields, dateOrder: v.optional(v.union(v.literal("dmy"), v.literal("mdy"))) },
  handler: async (ctx, { id, fields, dateOrder }) => {
    const app = await ownApplication(ctx), d = await ctx.db.get("documents", id);
    if (!d || d.applicationId !== app._id) throw new ConvexError("We couldn't find that document.");
    const item = itemsFor(app.workStatus).find((i) => i.id === d.itemId);
    if (d.status === "checking" || !d.readings || !item || item.type === "unlisted") throw new ConvexError("This document isn't ready to confirm.");
    if (d.readings.mdy && !dateOrder) throw new ConvexError("Choose which date is right first.");
    const read = dateOrder === "mdy" && d.readings.mdy ? d.readings.mdy : d.readings.dmy, corrections: typeof fields = {};
    for (const k of FIELDS_FOR[item.type]) {
      const value = fields[k]?.trim().slice(0, 200);
      if (value === undefined || value === (read.fields[k] ?? "")) continue;
      if (value && isDateField(k) && !isDate(value)) throw new ConvexError("One of the dates isn't a real date.");
      if (value && (k === "balance" || k === "cover") && !/^\d{1,12}(\.\d{1,2})?$/.test(value)) throw new ConvexError("Enter amounts as numbers only.");
      corrections[k] = value;
    }
    await ctx.db.patch("documents", id, { corrections, dateOrder, status: "done" });
    await recheck(ctx, app);
  },
});
