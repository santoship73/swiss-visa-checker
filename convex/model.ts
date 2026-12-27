// Shared server helpers. Every public function goes through ownApplication, so nobody can reach another person's data.
import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError } from "convex/values";
import { components } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { forgetPerson } from "./usage";
import { checkAll, dateDoubt } from "../shared/checker/rules";
import { todayInIndia } from "../shared/checker/dates";
import { itemsFor, route } from "../shared/routes/switzerland-india-tourist";

/** Who is signed in, or null. Taken from the session, never from anything the browser claims. */
export const currentUser = (ctx: Pick<QueryCtx, "auth" | "runQuery">): Promise<Id<"users"> | null> => getAuthUserId(ctx, components.auth);
export async function signedIn(ctx: QueryCtx) {
  const id = await currentUser(ctx);
  if (!id) throw new ConvexError("Please sign in again. Your earlier work is still here.");
  return id;
}
export const findApplication = (ctx: QueryCtx, userId: Id<"users">) => ctx.db.query("applications").withIndex("by_user", (q) => q.eq("userId", userId)).unique();
export async function ownApplication(ctx: QueryCtx) {
  const app = await findApplication(ctx, await signedIn(ctx));
  if (!app) throw new ConvexError("We couldn't find your application.");
  return app;
}
export const documentsOf = (ctx: QueryCtx, app: Doc<"applications">) =>
  ctx.db.query("documents").withIndex("by_application", (q) => q.eq("applicationId", app._id)).take(50);
const textOf = (ctx: QueryCtx, d: Doc<"documents">) => ctx.db.query("texts").withIndex("by_document", (q) => q.eq("documentId", d._id)).unique();

/** Removes the files, the text read from them and the result. */
export async function removeDocument(ctx: MutationCtx, d: Doc<"documents">) {
  for (const f of d.files) await ctx.storage.delete(f.storageId);
  const t = await textOf(ctx, d);
  if (t) await ctx.db.delete("texts", t._id);
  await ctx.db.delete("documents", d._id);
}

/** Removes everything about a person: trip, documents, results, Google link and every session. */
export async function removeAccount(ctx: MutationCtx, userId: Id<"users">) {
  const app = await findApplication(ctx, userId);
  if (app) {
    for (const d of await documentsOf(ctx, app)) await removeDocument(ctx, d);
    await ctx.db.delete("applications", app._id);
  }
  await forgetPerson(ctx, userId);
  await ctx.runMutation(components.authGoogle.provider.deleteUser, { userId });
  const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
  await ctx.runMutation(components.auth.public.revokeSessions, { sessionIds: sessions.map((s) => s.sessionId) });
  if (await ctx.db.get("users", userId)) await ctx.db.delete("users", userId);
}

/**
 * Checks every confirmed document again and saves the results.
 * Documents still waiting to be confirmed get early notes, so problems show at once, but never a result.
 */
export async function recheck(ctx: MutationCtx, app: Doc<"applications">) {
  const all = (await documentsOf(ctx, app)).filter((d) => d.readings && d.status !== "checking");
  // A date that reads two ways isn't used until the traveller chooses.
  const early = all.filter((d) => d.status === "confirm" && !d.readings!.mdy), done = all.filter((d) => d.status === "done");
  const input = async (d: Doc<"documents">) => ({
    itemId: d.itemId, corrections: d.corrections, text: (await textOf(ctx, d))?.text ?? "",
    reading: d.dateOrder === "mdy" && d.readings!.mdy ? d.readings!.mdy : d.readings!.dmy,
  });
  const items = itemsFor(app.workStatus), today = todayInIndia(Date.now()), confirmed = await Promise.all(done.map(input));
  const verdicts = checkAll(items, confirmed, app, today);
  // Kept apart, so unconfirmed details can never change a confirmed document's result.
  const guesses = early.length ? checkAll(items, [...confirmed, ...(await Promise.all(early.map(input)))], app, today) : new Map();
  for (const d of all) {
    const doubt = d.status === "confirm" ? dateDoubt(items.find((i) => i.id === d.itemId)?.type ?? "", d.readings!) : null;
    const v = d.status === "done" ? verdicts.get(d.itemId) : { result: undefined, notes: doubt ? [doubt] : early.includes(d) ? guesses.get(d.itemId)?.notes ?? [] : [] };
    if (v && JSON.stringify([v.result, v.notes]) !== JSON.stringify([d.result, d.notes])) await ctx.db.patch("documents", d._id, { result: v.result, notes: v.notes });
  }
  if (app.checklistVersion !== route.version) await ctx.db.patch("applications", app._id, { checklistVersion: route.version, checklistChange: route.whatChanged });
}
