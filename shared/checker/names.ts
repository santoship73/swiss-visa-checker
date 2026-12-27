const TITLES = new Set(["MR", "MRS", "MS", "MISS", "DR", "SHRI", "SMT", "KUM", "MSTR"]);

export function nameParts(name: string): string[] {
  let s = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  // Tickets write SURNAME/GIVEN NAMES.
  const slash = s.split("/");
  if (slash.length === 2) s = `${slash[1]} ${slash[0]}`;
  return s.replace(/[^A-Z ]+/g, " ").split(/\s+/).filter((p) => p && !TITLES.has(p));
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Only extra spaces, capitals, punctuation and titles are ignored. Anything else that is close is "unclear". */
export function compareNames(a: string, b: string): "match" | "unclear" | "different" {
  const x = nameParts(a), y = nameParts(b);
  if (!x.length || !y.length) return "unclear";
  const jx = x.join(""), jy = y.join("");
  if (jx === jy) return "match";
  if (x.some((p) => p.length > 1 && y.includes(p))) return "unclear";
  const initials = (p: string[], q: string[]) => p.every((t) => q.some((u) => (t.length === 1 || u.length === 1) && t[0] === u[0]));
  if (initials(x, y) || initials(y, x)) return "unclear";
  return distance(jx, jy) <= 2 ? "unclear" : "different";
}

/** Looks for the full name, in the same order, anywhere in a longer text. */
export function textHasName(text: string, name: string): boolean {
  const parts = nameParts(name);
  return parts.length > 1 && ` ${nameParts(text.replace(/\//g, " ")).join(" ")} `.includes(` ${parts.join(" ")} `);
}
