import { ConvexError, v, type Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { isDate, todayInIndia } from "../shared/checker/dates";
import { whatWasChecked } from "../shared/checker/good";
import { isSupported, itemsFor, route, selfChecksFor } from "../shared/routes/switzerland-india-tourist";
import { currentUser, documentsOf, findApplication, ownApplication, recheck, removeDocument, signedIn } from "./model";
import { trip } from "./schema";

const tripObject = v.object(trip);
function checkTrip(t: Infer<typeof tripObject>) {
  if (!isSupported(t)) throw new ConvexError("This route isn't supported yet.");
  if (!t.adult) throw new ConvexError("Children's applications aren't supported yet.");
  if (!isDate(t.departDate) || !isDate(t.returnDate)) throw new ConvexError("Enter both travel dates.");
  if (t.departDate < todayInIndia(Date.now())) throw new ConvexError("The departure date has already passed.");
  if (t.returnDate < t.departDate) throw new ConvexError("The return date is before the departure date.");
}

export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await currentUser(ctx), app = userId && (await findApplication(ctx, userId));
    if (!app) return null;
    const { ownerKey: _key, userId: _user, ...rest } = app;
    const items = itemsFor(app.workStatus), reasons = (d: Doc<"documents">) => {
      const item = items.find((i) => i.id === d.itemId), r = d.dateOrder === "mdy" && d.readings?.mdy ? d.readings.mdy : d.readings?.dmy;
      return d.result === "good" && item && r ? whatWasChecked(item, r, app) : [];
    };
    const documents = (await documentsOf(ctx, app)).map((d) => ({
      _id: d._id, itemId: d.itemId, status: d.status, result: d.result, notes: d.notes, corrections: d.corrections, dateOrder: d.dateOrder, deleteAt: d.deleteAt,
      files: d.files.map((f) => ({ name: f.name, size: f.size })),
      fields: d.readings?.dmy.fields, otherFields: d.readings?.mdy?.fields, readable: !!d.readings && d.readings.dmy.typeCheck === "ok", checked: reasons(d),
      stays: d.itemId === "hotel" ? (d.dateOrder === "mdy" && d.readings?.mdy ? d.readings.mdy : d.readings?.dmy)?.found ?? [] : [],
    }));
    return { ...rest, documents };
  },
});

/** Starts an application, or changes the trip and checks everything again. */
export const saveTrip = mutation({
  args: { trip: tripObject },
  handler: async (ctx, { trip }) => {
    const userId = await signedIn(ctx);
    checkTrip(trip);
    const app = await findApplication(ctx, userId);
    if (!app) {
      await ctx.db.insert("applications", { userId, ...trip, routeId: route.id, checklistVersion: route.version, selfChecked: [], notApplicable: [] });
      return;
    }
    await ctx.db.patch("applications", app._id, trip);
    // Documents that are no longer on the list are removed, as the page warns before saving.
    const wanted = new Set(itemsFor(trip.workStatus).map((i) => i.id));
    for (const d of await documentsOf(ctx, app)) if (!wanted.has(d.itemId)) await removeDocument(ctx, d);
    await recheck(ctx, (await ctx.db.get("applications", app._id))!);
  },
});

/** Runs when the app is opened, so results follow today's date and the newest checklist. */
export const refresh = mutation({
  args: {},
  handler: async (ctx) => { const userId = await currentUser(ctx), app = userId && (await findApplication(ctx, userId)); if (app) await recheck(ctx, app); },
});

const toggle = (list: string[], id: string, on: boolean) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id));
export const setSelfCheck = mutation({
  args: { id: v.string(), on: v.boolean() },
  handler: async (ctx, { id, on }) => {
    const app = await ownApplication(ctx);
    if (!selfChecksFor(app.workStatus).some((s) => s.id === id)) throw new ConvexError("That isn't on your list.");
    await ctx.db.patch("applications", app._id, { selfChecked: toggle(app.selfChecked, id, on) });
  },
});
export const setNotApplicable = mutation({
  args: { itemId: v.string(), on: v.boolean() },
  handler: async (ctx, { itemId, on }) => {
    const app = await ownApplication(ctx);
    if (itemId === "passport" || !itemsFor(app.workStatus).some((i) => i.id === itemId)) throw new ConvexError("That can't be skipped.");
    await ctx.db.patch("applications", app._id, { notApplicable: toggle(app.notApplicable, itemId, on) });
  },
});
