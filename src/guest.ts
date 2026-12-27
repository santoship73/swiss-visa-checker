import type { Application } from "./TripForm";

/** The trip of someone who hasn't signed in. It stays in this browser tab and is only sent to the server once they sign in. */
export type Trip = Pick<Application, "nationality" | "residence" | "destination" | "purpose" | "departDate" | "returnDate" | "adult" | "workStatus">;
const KEY = "trip";
export const keepTrip = (t: Trip) => sessionStorage.setItem(KEY, JSON.stringify(t));
export const dropTrip = () => sessionStorage.removeItem(KEY);
export function guestTrip(): Trip | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Trip | null; } catch { return null; }
}
/** The same shape as a saved application, with no documents, so the checklist can be shown before signing in. */
export const guestApp = (t: Trip) => ({ ...t, documents: [], selfChecked: [], notApplicable: [] }) as unknown as Application;
