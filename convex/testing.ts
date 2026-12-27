// For the automatic tests only. These can't be called from the website, and they refuse to run unless ALLOW_TEST_ACCOUNTS is "yes".
import { createFunctionHandle } from "convex/server";
import { v } from "convex/values";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { env, internalMutation } from "./_generated/server";
import { todayInIndia } from "../shared/checker/dates";
import { removeAccount } from "./model";

const MADE_UP = "@example.test";
const allowed = () => { if (env.ALLOW_TEST_ACCOUNTS !== "yes") throw new Error("Test accounts are off."); };

/** Signs in a made-up person through the same session system Google sign-in uses. */
export const signIn = internalMutation({
  args: { name: v.string(), userId: v.optional(v.id("users")) },
  handler: async (ctx, { name, userId }): Promise<{ accessToken: string; refreshToken: string; refreshTokenExpiresAt: number; userId: string }> => {
    allowed();
    const claims = { method: "google", profile: { id: `test-${name}`, name, email: name + MADE_UP, emailVerified: true } };
    const ttl = { accessTokenTtlSeconds: 600, refreshInactivityTimeoutSeconds: 3600, sessionMaxLifetimeSeconds: 7200 };
    return userId ? await ctx.runMutation(components.auth.public._internal_dangerous_signIn, { claims, componentPath: "authGoogle", userId, ...ttl })
      : await ctx.runMutation(components.auth.public._internal_dangerous_signUp, { claims, componentPath: "authGoogle", createUserHandle: await createFunctionHandle(internal.users.createUser), ...ttl });
  },
});
/** Signs in several made-up people at once, to keep the tests quick. */
export const signInMany = internalMutation({
  args: { names: v.array(v.string()), readNotice: v.boolean() },
  handler: async (ctx, { names, readNotice }): Promise<{ accessToken: string; refreshToken: string; refreshTokenExpiresAt: number; userId: string }[]> => {
    allowed();
    const out = [];
    for (const name of names) {
      const tokens = await ctx.runMutation(internal.testing.signIn, { name });
      if (readNotice) await ctx.db.patch("users", tokens.userId as Id<"users">, { readNoticeAt: Date.now() });
      out.push(tokens);
    }
    return out;
  },
});
/** Removes made-up people and everything they uploaded. Real accounts are never touched. */
export const clean = internalMutation({
  args: { userIds: v.array(v.id("users")) },
  handler: async (ctx, { userIds }) => {
    allowed();
    for (const id of userIds) if ((await ctx.db.get("users", id))?.email?.endsWith(MADE_UP)) await removeAccount(ctx, id);
  },
});
/** How much is stored for a made-up person's document, to prove that deleting really deletes. */
export const left = internalMutation({
  args: { id: v.id("documents"), storageIds: v.array(v.id("_storage")) },
  handler: async (ctx, { id, storageIds }) => {
    allowed();
    const files = await Promise.all(storageIds.map((s) => ctx.db.system.get("_storage", s)));
    return { document: (await ctx.db.get("documents", id)) ? 1 : 0, texts: (await ctx.db.query("texts").withIndex("by_document", (q) => q.eq("documentId", id)).collect()).length, files: files.filter(Boolean).length };
  },
});
/** Pretends a made-up person has already used this many uploads today. */
export const setUploads = internalMutation({
  args: { userId: v.id("users"), uploads: v.number() },
  handler: async (ctx, { userId, uploads }) => {
    allowed(); const key = `person:${userId}:${todayInIndia(Date.now())}`, row = await ctx.db.query("usage").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (row) await ctx.db.patch("usage", row._id, { uploads }); else await ctx.db.insert("usage", { key, uploads, bytes: 0 });
  },
});
export const storageIds = internalMutation({ args: { id: v.id("documents") }, handler: async (ctx, { id }) => { allowed(); return ((await ctx.db.get("documents", id))?.files ?? []).map((f) => f.storageId); } });
