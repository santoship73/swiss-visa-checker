export type FileKind = "pdf" | "heic" | "image" | "docx" | "text";

function has(bytes: Uint8Array, word: string, end = bytes.length): boolean {
  const first = word.charCodeAt(0);
  outer: for (let i = bytes.indexOf(first); i !== -1 && i + word.length <= end; i = bytes.indexOf(first, i + 1)) {
    for (let j = 1; j < word.length; j++) if (bytes[i + j] !== word.charCodeAt(j)) continue outer;
    return true;
  }
  return false;
}
const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** Works out what a file is from its contents, never from its name. */
export function sniff(b: Uint8Array): FileKind | null {
  if (b.length === 0) return null;
  if (has(b, "%PDF-", Math.min(b.length, 1024))) return "pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((x, i) => b[i] === x)) return "image";
  if (ascii(b, 4, 8) === "ftyp" && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(ascii(b, 8, 12))) return "heic";
  if (ascii(b, 0, 2) === "PK") return has(b, "word/document.xml") ? "docx" : null;
  if (b.includes(0)) return null;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b).trim() ? "text" : null;
  } catch {
    return null;
  }
}
