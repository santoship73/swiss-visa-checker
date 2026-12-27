import { ConvexError } from "convex/values";
import { MAX_FILE_BYTES, MAX_FILES_PER_DOCUMENT } from "../shared/limits";

const CONVEX = (import.meta.env.VITE_CONVEX_URL ?? import.meta.env.CONVEX_URL) as string;
export const convexUrl = CONVEX;
// In the cloud, uploads go to the ".site" address. The test server on this Mac uses the next port instead.
const uploadUrl = CONVEX.replace(/\.cloud$/, ".site").replace(/^(http:\/\/127\.0\.0\.1:)(\d+)$/, (_, host: string, port: string) => host + (Number(port) + 1)) + "/upload";
export const SIGN_IN_AGAIN = "Please sign in again. Your earlier work is still here.";
export const message = (e: unknown) => (e instanceof ConvexError ? String(e.data) : "Something went wrong. Check your connection and try again.");

/** Makes large photos smaller on the phone. If the browser can't open the photo, the original is sent. */
async function shrink(file: File): Promise<File> {
  if (!/^image\//.test(file.type) && !/\.(heic|heif)$/i.test(file.name)) return file;
  if (file.size < 1_200_000) return file;
  try {
    const img = await createImageBitmap(file), s = Math.min(1, 2600 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.86));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

/** Sends the files in one go, so a dropped connection never leaves half a document. Returns a problem to show, or null. */
export async function upload(token: string | null, itemId: string, chosen: File[]): Promise<string | null> {
  if (chosen.length > MAX_FILES_PER_DOCUMENT) return `Choose up to ${MAX_FILES_PER_DOCUMENT} files for one document.`;
  if (!token) return SIGN_IN_AGAIN;
  const form = new FormData();
  form.set("itemId", itemId);
  for (const f of await Promise.all(chosen.map(shrink))) {
    if (f.size > MAX_FILE_BYTES) return `“${f.name}” is larger than 5 MB, which is the limit for one file.`;
    form.append("files", f, f.name);
  }
  try {
    const r = await fetch(uploadUrl, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form, signal: AbortSignal.timeout(120_000) });
    const body = (await r.json()) as { error?: string };
    return r.ok ? null : body.error ?? "The upload didn't work. Please try again.";
  } catch { return "The connection dropped, and nothing was saved. Please try again."; }
}
