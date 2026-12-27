// @vitest-environment edge-runtime
import { convexTest } from "convex-test";
import core, { sessionIdentity } from "@convex-dev/auth/test";
import google from "@convex-dev/auth/components/google/test";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import schema from "../../convex/schema";
import { emptyReading, readDetails } from "../../shared/checker/extract";
import type { Id } from "../../convex/_generated/dataModel";
import { passportText } from "./passport";

const modules = import.meta.glob(["../../convex/**/*.ts", "!../../convex/reading.ts", "!../../convex/reader/**"]);
beforeEach(() => { vi.stubEnv("ALLOW_TEST_ACCOUNTS", "yes"); vi.stubEnv("ALLOW_UPLOADS", "yes"); vi.stubEnv("CONVEX_CLOUD_URL", "https://test.convex.cloud"); vi.stubEnv("CONVEX_SITE_URL", "https://test.convex.site"); vi.stubEnv("AUTH_GOOGLE_CLIENT_ID", "x"); vi.stubEnv("AUTH_GOOGLE_CLIENT_SECRET", "x"); });
const trip = { nationality: "India", residence: "India", destination: "Switzerland", purpose: "Tourism", departDate: "2090-05-10", returnDate: "2090-05-20", adult: true, workStatus: "employed" as const };
async function setup() {
  const t = convexTest(schema, modules);
  core.registerCore(t); google.registerGoogleOauth(t);
  const person = async (name: string) => {
    const tokens = await t.mutation(internal.testing.signIn, { name });
    return { ...tokens, userId: tokens.userId as Id<"users">, as: t.withIdentity(sessionIdentity(tokens)) };
  };
  const a = await person("a"), b = await person("b");
  await a.as.mutation(api.applications.saveTrip, { trip });
  await b.as.mutation(api.applications.saveTrip, { trip });
  const add = (itemId: string, deleteAt?: number) => t.run(async (ctx) => {
    const app = (await ctx.db.query("applications").collect()).find((x) => x.userId === a.userId)!;
    const id = await ctx.db.insert("documents", { applicationId: app._id, itemId, files: [{ storageId: await ctx.storage.store(new Blob(["x"])), name: "p.pdf", size: 1 }], status: "checking", corrections: {}, notes: [], deleteAt });
    await ctx.db.insert("texts", { documentId: id, text: "private" });
    return id;
  });
  const left = () => t.run(async (ctx) => ({ users: (await ctx.db.query("users").collect()).length, applications: (await ctx.db.query("applications").collect()).length, documents: (await ctx.db.query("documents").collect()).length, texts: (await ctx.db.query("texts").collect()).length, files: (await ctx.db.system.query("_storage").collect()).length }));
  return { t, a, b, id: await add("passport"), add, left };
}
test("one person never sees or changes another person's document", async () => {
  const { t, a, b, id } = await setup();
  expect((await a.as.query(api.applications.get, {}))!.documents).toHaveLength(1);
  expect((await b.as.query(api.applications.get, {}))!.documents).toHaveLength(0);
  expect(await t.query(api.applications.get, {})).toBeNull();
  await t.mutation(internal.documents.finish, { id, readings: readDetails("passport", [passportText()]) });
  await expect(b.as.mutation(api.documents.confirm, { id, fields: {} })).rejects.toThrow("couldn't find");
  await expect(b.as.mutation(api.documents.remove, { id })).rejects.toThrow("couldn't find");
});
test("the user id and file ids are never sent back", async () => {
  const { a } = await setup();
  expect(JSON.stringify(await a.as.query(api.applications.get, {}))).not.toMatch(/ownerKey|storageId|userId/);
});
test("a document removed while it is being read doesn't come back", async () => {
  const { t, id } = await setup();
  await t.run((ctx) => ctx.db.delete("documents", id));
  await t.mutation(internal.documents.finish, { id, readings: readDetails("bank", ["x"]), text: "late" });
  expect((await t.run((ctx) => ctx.db.query("texts").collect())).filter((x) => x.text === "late")).toHaveLength(0);
});
test("D18 reading that takes too long stops with a message, and a late result is ignored", async () => {
  const { t, a, id } = await setup();
  await t.mutation(internal.documents.stop, { id });
  await t.mutation(internal.documents.finish, { id, readings: readDetails("passport", [passportText()]) });
  const d = (await a.as.query(api.applications.get, {}))!.documents[0];
  expect(d).toMatchObject({ status: "done", result: "unsure" });
  expect(d.notes[0].text).toContain("too long");
});
test("other routes, children and wrong dates are refused", async () => {
  const { a } = await setup(), save = (x: object) => a.as.mutation(api.applications.saveTrip, { trip: { ...trip, ...x } });
  await expect(save({ destination: "France" })).rejects.toThrow("isn't supported");
  await expect(save({ adult: false })).rejects.toThrow("Children");
  await expect(save({ returnDate: "2090-05-01" })).rejects.toThrow("before");
  await expect(save({ departDate: "2020-01-01" })).rejects.toThrow("passed");
});
test("changing work status removes documents no longer on the list, with their files", async () => {
  const { a, add, left } = await setup();
  await add("payslips");
  await a.as.mutation(api.applications.saveTrip, { trip: { ...trip, workStatus: "retired" } });
  expect((await a.as.query(api.applications.get, {}))!.documents.map((d) => d.itemId)).toEqual(["passport"]);
  expect(await left()).toMatchObject({ documents: 1, texts: 1, files: 1 });
});

test("P1, P2 every private action is refused when signed out", async () => {
  const { t, id, left } = await setup(), before = await left(), no = "Please sign in again";
  expect(await t.query(api.users.me, {})).toBeNull();
  for (const run of [
    () => t.mutation(api.applications.saveTrip, { trip }), () => t.mutation(api.applications.setSelfCheck, { id: "x", on: true }), () => t.mutation(api.applications.setNotApplicable, { itemId: "passport", on: true }),
    () => t.mutation(api.documents.confirm, { id, fields: {} }), () => t.mutation(api.documents.remove, { id }),
    () => t.mutation(api.users.acceptNotice, {}), () => t.mutation(api.users.deleteDocuments, {}), () => t.mutation(api.users.deleteAccount, {}),
  ]) await expect(run()).rejects.toThrow(no);
  expect((await t.fetch("/upload", { method: "POST", body: new FormData() })).status).toBe(401);
  expect(await left()).toEqual(before);
});
test("P3 signing out ends access at once, even with the old token", async () => {
  const { t, a } = await setup();
  await t.mutation(api.auth.signOut, { refreshToken: a.refreshToken });
  expect(await a.as.query(api.applications.get, {})).toBeNull();
  await expect(a.as.mutation(api.users.deleteDocuments, {})).rejects.toThrow("sign in again");
});
test("P7 a document deleted while it's being checked never comes back", async () => {
  const { t, a, id, left } = await setup();
  await a.as.mutation(api.documents.remove, { id });
  await t.mutation(internal.documents.finish, { id, readings: readDetails("passport", [passportText()]), text: "late" });
  await t.mutation(internal.documents.stop, { id });
  expect(await left()).toMatchObject({ documents: 0, texts: 0, files: 0 });
});
test("deleting my documents keeps the trip and other people's things", async () => {
  const { a, add, left } = await setup(); await add("bank");
  await a.as.mutation(api.users.deleteDocuments, {});
  expect(await left()).toEqual({ users: 2, applications: 2, documents: 0, texts: 0, files: 0 });
});
test("P8 deleting an account removes everything and every session, and nobody else's", async () => {
  const { t, a, b, left } = await setup();
  const other = await t.mutation(internal.testing.signIn, { name: "a", userId: a.userId });
  await a.as.mutation(api.users.deleteAccount, {});
  expect(await left()).toEqual({ users: 1, applications: 1, documents: 0, texts: 0, files: 0 });
  expect(await t.withIdentity(sessionIdentity(other)).query(api.applications.get, {})).toBeNull();
  expect(await b.as.query(api.users.me, {})).toMatchObject({ name: "b" });
});
test("P11 automatic deletion removes the file, text and result", async () => {
  const { t, id, left } = await setup();
  await t.mutation(internal.documents.expire, { id });
  expect(await left()).toMatchObject({ applications: 2, documents: 0, texts: 0, files: 0 });
  await t.mutation(internal.documents.expire, { id });
});
test("uploads are kept for 30 days, and need “Before you upload” first", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"] }); // so the 30-day timer stays waiting
  const { t, a } = await setup();
  const problem = () => t.query(internal.documents.uploadProblem, { userId: a.userId, itemId: "bank", bytes: 1 });
  expect(await problem()).toContain("Before you upload");
  await a.as.mutation(api.users.acceptNotice, {});
  expect(await problem()).toBeNull();
  const id = await t.mutation(internal.documents.begin, { userId: a.userId, itemId: "bank", files: [{ storageId: await t.run((ctx) => ctx.storage.store(new Blob(["x"]))), name: "b.pdf", size: 1 }] });
  const d = (await t.run((ctx) => ctx.db.get("documents", id)))!;
  expect(Math.round((d.deleteAt! - d._creationTime) / 86_400_000)).toBe(30);
  vi.useRealTimers();
});
test("test accounts can't be made unless the setting is on", async () => {
  const { t } = await setup(); vi.stubEnv("ALLOW_TEST_ACCOUNTS", "");
  await expect(t.mutation(internal.testing.signIn, { name: "z" })).rejects.toThrow("off");
});

const cert = (dates: string) => `TRAVEL INSURANCE CERTIFICATE\nBajaj Allianz General Insurance Co. Ltd\nInsured name: ANANYA VERMATEST\n${dates}\nMedical expenses sum insured: EUR 50,000\nValid in: Schengen countries\nCovers medical repatriation, urgent medical attention and emergency hospital treatment`;
const got = async (a: Awaited<ReturnType<typeof setup>>["a"], item: string) => (await a.as.query(api.applications.get, {}))!.documents.find((d) => d.itemId === item)!;
test("clear insurance dates need no confirming; an unconfirmed passport still doesn't count", async () => {
  const { t, a, id, add } = await setup(), insurance = await add("insurance");
  await t.mutation(internal.documents.finish, { id: insurance, readings: readDetails("insurance", [cert("Policy period: 10 May 2090 to 18 May 2090")]) });
  expect(await got(a, "insurance")).toMatchObject({ status: "done", result: "fix", fields: { end: "2090-05-18" } });
  await t.mutation(internal.documents.finish, { id, readings: readDetails("passport", [passportText()]) });
  expect((await got(a, "insurance")).notes.some((n) => n.text.includes("need your passport first"))).toBe(true);
  expect((await got(a, "passport")).result).toBeUndefined();
});
const LETTER = (x: string) => `MADEUP LTD\nTo whom it may concern\nNo objection to the trip ${x} for tourism. Human Resources`, FLIGHT = (x: string) => `FLIGHT RESERVATION\nBooking reference: MADEUP\nPassenger: ANANYA VERMATEST\n${x}`, HOTEL = (x: string) => `HOTEL CONFIRMATION\nMadeup Alpine Hotel\nGuest name: ANANYA VERMATEST\n${x}`;
test("papers without trip dates show problems before confirming, but never a result", async () => {
  const { t, a, add } = await setup(), id = await add("bank");
  await t.mutation(internal.documents.finish, { id, readings: readDetails("bank", ["STATEMENT OF ACCOUNT\nAccount holder: ANANYA VERMATEST\nStatement period: 01 Oct 2026 to 31 Oct 2026\nAccount number 1 Transaction Balance\nClosing balance 1,000.00\nPage 1 of 1"]) });
  const d = await got(a, "bank"); expect(d.result).toBeUndefined(); expect(d).toMatchObject({ status: "confirm", notes: expect.arrayContaining([expect.objectContaining({ level: "fix" })]) });
});
test.each([
  ["letter", LETTER("from 12 May 2090 to 20 May 2090"), "fix"], ["flight", FLIGHT("12 May 2090 Bengaluru to Zurich\n20 May 2090 Zurich to Bengaluru"), "unsure"], ["hotel", HOTEL("Check-in: 12 May 2090\nCheck-out: 20 May 2090"), "unsure"],
] as const)("clear %s dates need no confirming", async (type, text, result) => {
  const { t, a, add } = await setup(), id = await add(type);
  await t.mutation(internal.documents.finish, { id, readings: readDetails(type, [text]) }); expect(await got(a, type)).toMatchObject({ status: "done", result, fields: { start: "2090-05-12", end: "2090-05-20" } });
});
test.each([
  ["letter", LETTER("from 10 May 2090 to 20 May 2090, with leave from 10 May 2090 to 22 May 2090"), "more than one set"], ["letter", LETTER("soon"), "couldn't find"], ["letter", LETTER("from 03/04/2090 to 05/06/2090"), "two ways"],
  ["flight", FLIGHT("10 May 2090 Bengaluru to Zurich"), "couldn't find"], ["flight", FLIGHT("03/04/2090 Bengaluru to Zurich\n05/06/2090 Zurich to Bengaluru"), "two ways"],
  ["hotel", HOTEL("Check-in: 10 May 2090\nCheck-out: 18 May 2090\nCheck-out: 20 May 2090"), "more than one set"], ["hotel", HOTEL("Check-in: 10 May 2090\nCheck-out: ask reception"), "couldn't find"],
] as const)("unclear %s dates ask the traveller and are never used: %s", async (type, text, why) => {
  const { t, a, add } = await setup(), id = await add(type);
  await t.mutation(internal.documents.finish, { id, readings: readDetails(type, [text]) }); const d = await got(a, type);
  expect(d.status).toBe("confirm"); expect(d.result).toBeUndefined(); expect(d.notes).toHaveLength(1); expect(d.notes[0].level).toBe("unsure"); expect(d.notes[0].text).toContain(why);
});
test("dates typed for an unreadable letter show a problem, but never make it good", async () => {
  const { t, a, add } = await setup(), id = await add("letter");
  await t.mutation(internal.documents.finish, { id, readings: { dmy: emptyReading() } });
  await a.as.mutation(api.documents.confirm, { id, fields: { start: "2090-05-12", end: "2090-05-20" } }); expect((await got(a, "letter")).result).toBe("fix");
  await a.as.mutation(api.documents.confirm, { id, fields: { start: "2090-05-10", end: "2090-05-20" } }); expect((await got(a, "letter")).result).toBe("unsure");
});
test.each([
  ["two ways", () => readDetails("insurance", [cert("Policy period: 03/04/2090 to 05/06/2090")]), "two ways"],
  ["missing", () => readDetails("insurance", [cert("Policy period: see schedule")]), "couldn't find"],
  ["conflicting", () => readDetails("insurance", [cert("Policy period: 10 May 2090 to 18 May 2090\nPeriod of cover: 10 May 2090 to 20 May 2090")]), "more than one set"],
  ["faint", () => readDetails("insurance", [cert("Policy period: 10 May 2090 to 20 May 2090")], true), "hard to read"],
  ["unreadable", () => ({ dmy: emptyReading() }), "too blurry"],
])("insurance dates that are %s ask the traveller and are never used", async (_, make, why) => {
  const { t, a, add } = await setup(), id = await add("insurance");
  await t.mutation(internal.documents.finish, { id, readings: make() });
  const d = await got(a, "insurance"); expect(d.status).toBe("confirm"); expect(d.result).toBeUndefined();
  expect(d.notes).toHaveLength(1); expect(d.notes[0]).toMatchObject({ level: "unsure" }); expect(d.notes[0].text).toContain(why);
});
test("typing dates for an unreadable policy shows short cover, but never makes it good", async () => {
  const { t, a, add } = await setup(), id = await add("insurance");
  await t.mutation(internal.documents.finish, { id, readings: { dmy: emptyReading() } });
  await a.as.mutation(api.documents.confirm, { id, fields: { start: "2090-05-10", end: "2090-05-18" } }); expect((await got(a, "insurance")).result).toBe("fix");
  await a.as.mutation(api.documents.confirm, { id, fields: { start: "2090-05-10", end: "2090-05-20" } }); expect((await got(a, "insurance")).result).toBe("unsure");
});
test("uploads are refused unless they're switched on", async () => {
  const { t } = await setup(); for (const off of ["", "no"]) { vi.stubEnv("ALLOW_UPLOADS", off); expect((await t.fetch("/upload", { method: "POST", body: new FormData() })).status).toBe(403); }
});

/** Sends uploads through the same function the website's upload uses, with the usual limits. */
async function uploads() {
  // The 30-day deletion is longer than a JavaScript timer can hold, so here it would fire at once. The real server keeps its own schedule.
  vi.useFakeTimers({ toFake: ["setTimeout"] }); onTestFinished(() => { vi.useRealTimers(); });
  const s = await setup(), { t, a, b } = s;
  await t.run(async (ctx) => { for (const u of [a, b]) await ctx.db.patch("users", u.userId, { readNoticeAt: 1 }); });
  const send = async (p: typeof a, size = 1000) => { const storageId = await t.run((ctx) => ctx.storage.store(new Blob(["x"]))); return await t.mutation(internal.documents.begin, { userId: p.userId, itemId: "passport", files: [{ storageId, name: "p.pdf", size }] }); };
  const why = (p: typeof a, bytes = 1000) => t.query(internal.documents.uploadProblem, { userId: p.userId, itemId: "passport", bytes });
  const set = (key: string, uploads: number, bytes = 0) => t.run((ctx) => ctx.db.insert("usage", { key, uploads, bytes }).then(() => {}));
  const day = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  return { ...s, send, why, set, day };
}
test("limit per person: the 20th upload works, the 21st doesn't, and deleting gives nothing back", async () => {
  const { a, b, send, why } = await uploads(); let last;
  for (let i = 0; i < 20; i++) { expect(await why(a)).toBeNull(); last = await send(a); }
  expect(await why(a)).toContain("today's limit of 20 uploads"); await expect(send(a)).rejects.toThrow("today's limit");
  await a.as.mutation(api.documents.remove, { id: last! }); await a.as.mutation(api.users.deleteDocuments, {}); expect(await why(a)).toContain("today's limit");
  expect(await why(b)).toBeNull(); await send(b);
});
test("limit for everyone: the 100th upload works, the 101st is refused for all", async () => {
  const { a, b, send, why, set, day } = await uploads(); await set(`day:${day}`, 99);
  await send(a); for (const p of [a, b]) { expect(await why(p)).toContain("today's limit for everyone"); await expect(send(p)).rejects.toThrow("for everyone"); }
});
test("limit for the month counts size, and a new day or month starts again", async () => {
  const { a, why, set, day } = await uploads(), MB = 1024 * 1024; await set(`month:${day.slice(0, 7)}`, 5, 449 * MB); await set(`person:${a.userId}:2020-01-01`, 999); await set("day:2020-01-01", 999); await set("month:2020-01", 1, 999 * MB);
  expect(await why(a, MB)).toBeNull(); expect(await why(a, MB + 1)).toContain("this month's limit");
});
test("deleting an account also removes its upload count, but not the totals", async () => {
  const { t, a, send } = await uploads(); await send(a); await a.as.mutation(api.users.deleteAccount, {});
  const kept = await t.run((ctx) => ctx.db.query("usage").collect()); expect(kept.map((r) => r.key.split(":")[0]).sort()).toEqual(["day", "month"]); expect(JSON.stringify(kept)).not.toContain(a.userId);
});
