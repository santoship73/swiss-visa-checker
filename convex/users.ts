import { vGoogleProfile } from "@convex-dev/auth/methods/google/server";
import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { currentUser, documentsOf, findApplication, removeAccount, removeDocument, signedIn } from "./model";

const method = v.object({ name: v.literal("google"), profile: vGoogleProfile });

export const createUser = internalMutation({
  args: { method },
  returns: v.id("users"),
  handler: (ctx, { method: { profile } }) => ctx.db.insert("users", { name: profile.name, email: profile.email }),
});
export const onSignIn = internalMutation({
  args: { method, userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { method: { profile }, userId }) => { await ctx.db.patch("users", userId, { name: profile.name, email: profile.email }); return null; },
});

export const current = internalQuery({ args: {}, handler: (ctx) => currentUser(ctx) });
export const me = query({
  args: {},
  handler: async (ctx) => {
    const id = await currentUser(ctx), user = id && (await ctx.db.get("users", id));
    return user ? { name: user.name, email: user.email, readNotice: !!user.readNoticeAt } : null;
  },
});
export const acceptNotice = mutation({ args: {}, handler: async (ctx) => { await ctx.db.patch("users", await signedIn(ctx), { readNoticeAt: Date.now() }); } });

export const deleteDocuments = mutation({
  args: {},
  handler: async (ctx) => {
    const app = await findApplication(ctx, await signedIn(ctx));
    if (app) for (const d of await documentsOf(ctx, app)) await removeDocument(ctx, d);
  },
});
export const deleteAccount = mutation({ args: {}, handler: async (ctx) => { await removeAccount(ctx, await signedIn(ctx)); } });
