import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const workStatus = v.union(v.literal("employed"), v.literal("self-employed"), v.literal("retired"), v.literal("student"), v.literal("other"));
export const trip = {
  nationality: v.string(), residence: v.string(), destination: v.string(), purpose: v.string(),
  departDate: v.string(), returnDate: v.string(), adult: v.boolean(), workStatus,
};
const text = v.optional(v.string());
export const fields = v.object({ name: text, dob: text, issueDate: text, expiryDate: text, start: text, end: text, balance: text, cover: text });
const docType = v.union(...(["passport", "letter", "insurance", "flight", "hotel", "payslip", "bank", "itr", "business", "income", "studentId"] as const).map((t) => v.literal(t)));
export const reading = v.object({
  fields, typeCheck: v.union(v.literal("ok"), v.literal("wrong"), v.literal("unknown"), v.literal("mixed")), looksLike: v.optional(docType),
  pagesSeen: v.array(v.number()), pagesTotal: v.number(), pageCount: v.number(), flags: v.array(v.string()), found: v.array(v.string()),
  insurer: text, currency: text,
});
export const readings = v.object({ dmy: reading, mdy: v.optional(reading) });
const level = v.union(v.literal("fix"), v.literal("unsure"));
export const note = v.object({ level, text: v.string(), next: v.string(), short: text, values: v.optional(v.array(v.object({ label: v.string(), value: v.string() }))), rule: text });
export const result = v.union(v.literal("good"), v.literal("fix"), v.literal("unsure"));

export default defineSchema({
  users: defineTable({ name: text, email: text, readNoticeAt: v.optional(v.number()) }),
  applications: defineTable({
    userId: v.optional(v.id("users")),
    // From Part 1, before sign-in. Nothing reads it any more.
    ownerKey: v.optional(v.string()),
    ...trip,
    routeId: v.string(),
    checklistVersion: v.string(),
    checklistChange: v.optional(v.string()),
    selfChecked: v.array(v.string()),
    notApplicable: v.array(v.string()),
  }).index("by_user", ["userId"]),
  documents: defineTable({
    applicationId: v.id("applications"),
    itemId: v.string(),
    files: v.array(v.object({ storageId: v.id("_storage"), name: v.string(), size: v.number() })),
    status: v.union(v.literal("checking"), v.literal("confirm"), v.literal("done")),
    readings: v.optional(readings),
    dateOrder: v.optional(v.union(v.literal("dmy"), v.literal("mdy"))),
    corrections: fields,
    result: v.optional(result),
    notes: v.array(note),
    /** When the file, its text and its result are deleted automatically. */
    deleteAt: v.optional(v.number()),
  }).index("by_application", ["applicationId", "itemId"]),
  // How many uploads were accepted, per person per day, and per day and month for everyone.
  usage: defineTable({ key: v.string(), uploads: v.number(), bytes: v.number() }).index("by_key", ["key"]),
  // The text read from a document, kept apart so it is only loaded when names are compared.
  texts: defineTable({ documentId: v.id("documents"), text: v.string() }).index("by_document", ["documentId"]),
});
