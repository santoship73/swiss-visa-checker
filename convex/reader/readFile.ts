"use node";
import { createCanvas, loadImage, type Canvas } from "@napi-rs/canvas";
import { dirname, join } from "node:path";
import type { Page, Worker } from "tesseract.js";
import { findDates } from "../../shared/checker/dates";
import { MAX_OCR_PAGES, MIN_DATE_CONFIDENCE, MIN_CONFIDENCE, OCR_TRY_MS } from "../../shared/limits";
import { sniff } from "../../shared/sniff";

export type Method = "pdf-text" | "pdf-ocr" | "photo-ocr" | "word" | "text";
export type ReadResult =
  | { ok: true; method: Method; pages: string[]; confidence: number | null; turned: number; faintDates?: boolean }
  | { ok: false; reason: "locked" | "unsupported" | "damaged" | "too-long" | "unreadable" };

const MAX_SIDE = 2600; // large phone photos are shrunk to this before reading
const GOOD_ENOUGH = Math.max(75, MIN_CONFIDENCE); // below this, try the photo at other angles

async function startOcr(): Promise<Worker> {
  const { createWorker } = await import("tesseract.js");
  // Must be a real import: Convex only uploads packages the code imports.
  const eng = (await import("@tesseract.js-data/eng")).default;
  const langPath = join(dirname(eng.langPath), "4.0.0_best_int");
  // Language data comes from our own package, so nothing is fetched from another site.
  return await createWorker("eng", 1, { langPath, gzip: true, cacheMethod: "none" });
}

function turn(src: Canvas, deg: number): Canvas {
  if (!deg) return src;
  const side = deg % 180 !== 0;
  const c = createCanvas(side ? src.height : src.width, side ? src.width : src.height);
  const g = c.getContext("2d");
  g.translate(c.width / 2, c.height / 2);
  g.rotate((deg * Math.PI) / 180);
  g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

/** Dark or grainy pictures can keep OCR busy for minutes, so each try has a time limit. */
class Unreadable extends Error {}
async function recognize(worker: Worker, png: Buffer) {
  let timer: NodeJS.Timeout | undefined;
  const limit = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Unreadable()), OCR_TRY_MS); });
  try { return (await Promise.race([worker.recognize(png, {}, { text: true, blocks: true }), limit])).data; } finally { clearTimeout(timer); }
}

/** True if any part of a date was hard to read. Lines without a date don't matter. */
const faint = (data: Page) => (data.blocks ?? []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).filter((l) => findDates(l.text, "dmy").length)
  .some((l) => l.words.some((w) => /\d|^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(w.text) && w.confidence < MIN_DATE_CONFIDENCE));

async function ocr(worker: Worker, page: Canvas) {
  let best = { text: "", confidence: -1, turned: 0, faintDates: false };
  for (const deg of [0, 90, 270, 180]) {
    const data = await recognize(worker, turn(page, deg).toBuffer("image/png"));
    if (data.confidence > best.confidence) best = { text: data.text, confidence: data.confidence, turned: deg, faintDates: faint(data) };
    if (best.confidence >= GOOD_ENOUGH) break;
  }
  return best;
}

async function toCanvas(bytes: Buffer): Promise<Canvas> {
  const img = await loadImage(bytes);
  const s = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const c = createCanvas(Math.round(img.width * s), Math.round(img.height * s));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export async function readFile(bytes: Buffer): Promise<ReadResult> {
  const kind = sniff(bytes);
  if (!kind) return { ok: false, reason: "unsupported" };
  if (kind === "text") return { ok: true, method: "text", pages: [bytes.toString("utf8")], confidence: null, turned: 0 };
  let worker: Worker | null = null;
  try {
    if (kind === "docx") {
      const mammoth = (await import("mammoth")).default;
      const { value } = await mammoth.extractRawText({ buffer: bytes });
      return { ok: true, method: "word", pages: [value], confidence: null, turned: 0 };
    }
    if (kind === "pdf") {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
      const pages: string[] = [];
      let low: number | null = null, turned = 0, scanned = 0, faintDates = false;
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        const text = content.items.map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : " ") : "")).join("");
        if (text.trim().length > 20) { pages.push(text); continue; }
        if (++scanned > MAX_OCR_PAGES) return { ok: false, reason: "too-long" };
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(4, 2300 / Math.max(base.width, base.height)) });
        const c = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
        await page.render({ canvas: c as never, canvasContext: c.getContext("2d") as never, viewport }).promise;
        worker ??= await startOcr();
        const r = await ocr(worker, c);
        pages.push(r.text); turned = r.turned; faintDates ||= r.faintDates; low = Math.min(low ?? 100, r.confidence);
      }
      return { ok: true, method: low === null ? "pdf-text" : "pdf-ocr", pages, confidence: low, turned, faintDates };
    }
    let img = bytes;
    if (kind === "heic") {
      const convert = (await import("heic-convert")).default;
      img = Buffer.from(await convert({ buffer: bytes as never, format: "JPEG", quality: 0.92 }));
    }
    const canvas = await toCanvas(img);
    worker = await startOcr();
    const r = await ocr(worker, canvas);
    return { ok: true, method: "photo-ocr", pages: [r.text], confidence: r.confidence, turned: r.turned, faintDates: r.faintDates };
  } catch (e) {
    if ((e as Error)?.name === "PasswordException") return { ok: false, reason: "locked" };
    if (e instanceof Unreadable) return { ok: false, reason: "unreadable" };
    return { ok: false, reason: "damaged" };
  } finally {
    await worker?.terminate();
  }
}
