import { expect, test } from "vitest";
// @ts-expect-error a plain script, with no types
import { correct, problems, textIn } from "../../agent/text.mjs";

const why = (code: string) => problems(textIn("a.tsx", code)).found.map((p: { why: string; bad: string }) => `${p.why}: ${p.bad}`).join("; ");

test("finds the text people see, and not code, class names or links", () => {
  const all = textIn("a.tsx", `const A = () => <div className="two words here"><h1>Your trip</h1><p>We checked <b>your passport</b> on {day}.</p><a href="/some page" aria-label="Open the list">Go</a></div>; throw new Error("For the developer only");`).map((t: { text: string }) => t.text);
  expect(all).toEqual(expect.arrayContaining(["Your trip", "We checked your passport on [ ].", "Open the list"]));
  expect(all.join()).not.toMatch(/two words|developer|some page/);
});
test.each([["<p>Upload the the file.</p>", "word typed twice"], ["<p>Please log in again.</p>", "sign in"], ["<p>Your visa will be approved.</p>", "promise of a visa"], ["<p>Invalid file.</p>", "computer word"], ["<p>Choose a color you like.</p>", "British spelling"]])("flags %s", (code, reason) => { expect(why(`const A = () => ${code}`)).toContain(reason); });
test.runIf(process.platform === "darwin")("flags misspelt words, and only those", () => { expect(why("const A = () => <p>Your pasport, insurence and accomodation aren't organised in colour yet.</p>")).toBe("spelling: pasport; spelling: insurence; spelling: accomodation"); });
test("doesn't flag the honest warning", () => { expect(why("const A = () => <p>This doesn't mean your visa will be approved.</p>")).toBe(""); });
test("corrects only the safe ones, and leaves the rest of the code alone", () => {
  const code = `const the = 1; const A = () => <p className="the the">Upload the the file. It does not work, click it.</p>;`, r = correct(code, problems(textIn("a.tsx", code)).found);
  expect(r.code).toBe(`const the = 1; const A = () => <p className="the the">Upload the file. It doesn't work, click it.</p>;`);
  expect(r.left.map((p: { bad: string }) => p.bad)).toEqual(["click"]);
});
test("a ' is never put where it would break the code", () => { const code = `const x = 'You do not need this one.';`; expect(correct(code, problems(textIn("a.ts", code)).found).code).toBe(code); });
