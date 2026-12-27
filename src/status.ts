import { itemsFor, type ChecklistItem } from "../shared/routes/switzerland-india-tourist";
import type { Application } from "./TripForm";

export type Status = "upload" | "checking" | "confirm" | "good" | "fix" | "unsure";
export const STATUS: Record<Status, { text: string; mark: string }> = {
  upload: { text: "To upload", mark: "" }, checking: { text: "Checking…", mark: "" }, confirm: { text: "Check the details", mark: "" },
  good: { text: "Good", mark: "✓" }, fix: { text: "Needs fixing", mark: "!" }, unsure: { text: "Not sure", mark: "?" },
};
export function statusOf(item: ChecklistItem, app: Application): Status {
  if (item.type === "unlisted" || app.notApplicable.includes(item.id)) return "unsure";
  const d = app.documents.find((x) => x.itemId === item.id);
  return !d ? "upload" : d.status === "done" ? d.result ?? "unsure" : d.status;
}
const lower = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

/** The one thing to do next: the passport first, because other names are compared with it, then the most serious problem. */
export function nextStep(app: Application, except?: string) {
  const items = itemsFor(app.workStatus).filter((i) => i.id !== except && i.type !== "unlisted" && !app.notApplicable.includes(i.id));
  const by = (s: Status) => items.find((i) => statusOf(i, app) === s);
  const passport = items.find((i) => i.id === "passport" && statusOf(i, app) === "upload");
  const item = passport ?? by("fix") ?? by("confirm") ?? by("unsure") ?? by("upload");
  if (!item) return null;
  const name = lower(item.title), s = statusOf(item, app);
  const [text, button] = s === "upload" ? [`Next: upload your ${name}`, `Upload ${name}`] : s === "confirm" ? [`Next: check what we read from your ${name}`, "Check the details"]
    : s === "fix" ? [`Next: fix your ${name}`, `Fix ${name}`] : [`Next: look at your ${name} again`, `Look at ${name}`];
  return { item, text, button };
}
