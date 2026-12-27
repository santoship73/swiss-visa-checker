// Upload limits, so heavy use can't take the app past Convex's Free plan. Days and months follow India's calendar.
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { env, internalMutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { todayInIndia } from "../shared/checker/dates";
import { EVERYONE_DAILY_UPLOADS, MB, MONTHLY_MB, PERSON_DAILY_UPLOADS } from "../shared/limits";

const rowFor = (ctx: QueryCtx, key: string) => ctx.db.query("usage").withIndex("by_key", (q) => q.eq("key", key)).unique();
const keys = (userId: Id<"users">) => { const day = todayInIndia(Date.now()); return { person: `person:${userId}:${day}`, day: `day:${day}`, month: `month:${day.slice(0, 7)}` }; };
const number = (set: string | undefined, usual: number) => (set !== undefined && /^\d+$/.test(set) ? Number(set) : usual);

/** Why nobody, or this person, can upload any more for now. Null if they can. */
export async function limitReached(ctx: QueryCtx, userId: Id<"users">, bytes: number): Promise<string | null> {
  const k = keys(userId), person = await rowFor(ctx, k.person), day = await rowFor(ctx, k.day), month = await rowFor(ctx, k.month);
  const each = number(env.PERSON_DAILY_UPLOADS, PERSON_DAILY_UPLOADS);
  if ((person?.uploads ?? 0) >= each) return `You've reached today's limit of ${each} uploads. Your work is saved. Please try again tomorrow.`;
  if ((day?.uploads ?? 0) >= number(env.EVERYONE_DAILY_UPLOADS, EVERYONE_DAILY_UPLOADS)) return "We've reached today's limit for everyone. Your work is saved. Please try again tomorrow.";
  if ((month?.bytes ?? 0) + bytes > number(env.MONTHLY_MB, MONTHLY_MB) * MB) return "We've reached this month's limit for everyone. Your work is saved. Please try again next month.";
  return null;
}

/** Counts one accepted upload. Deleting a document never gives it back. */
export async function countUpload(ctx: MutationCtx, userId: Id<"users">, bytes: number) {
  const k = keys(userId);
  for (const key of [k.person, k.day, k.month]) {
    const row = await rowFor(ctx, key);
    if (row) { await ctx.db.patch("usage", row._id, { uploads: row.uploads + 1, bytes: row.bytes + bytes }); continue; }
    const id = await ctx.db.insert("usage", { key, uploads: 1, bytes });
    if (key !== k.month) await ctx.scheduler.runAfter(48 * 3600_000, internal.usage.forget, { id });
  }
}
export const forget = internalMutation({ args: { id: v.id("usage") }, handler: async (ctx, { id }) => { if (await ctx.db.get("usage", id)) await ctx.db.delete("usage", id); } });
/** Today's count for one person goes with their account. The totals hold nothing personal. */
export async function forgetPerson(ctx: MutationCtx, userId: Id<"users">) {
  const start = `person:${userId}:`;
  for (const r of await ctx.db.query("usage").withIndex("by_key", (q) => q.gte("key", start).lt("key", start + "~")).take(10)) await ctx.db.delete("usage", r._id);
}
