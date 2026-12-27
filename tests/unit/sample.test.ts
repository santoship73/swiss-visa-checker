import { describe, expect, test } from "vitest";
import { missingDays, runs, sayDays } from "../../shared/checker/timeline";
import { checkSample, SAMPLE_TRIP, samplePapers, type SampleId, type SamplePaper } from "../../shared/sample";

const trip = { start: SAMPLE_TRIP.departDate, end: SAMPLE_TRIP.returnDate };
const having = (id: SampleId, change: Partial<SamplePaper>) => samplePapers.map((p) => (p.id === id ? { ...p, ...change } : p));
const results = (papers: SamplePaper[]) => Object.fromEntries([...checkSample(papers)].map(([id, v]) => [id, v.result]));
const insured = (end: string) => missingDays(trip, having("insurance", { end }).find((p) => p.id === "insurance")!);

describe("Try a sample", () => {
  test("only the insurance is wrong, and it needs fixing", () => {
    expect(results(samplePapers)).toEqual({ flight: "good", hotel: "good", insurance: "fix", letter: "good", passport: "good" });
    const [note, ...more] = checkSample(samplePapers).get("insurance")!.notes;
    expect(more).toEqual([]);
    expect(note.text).toContain("4 May 2027 to 12 May 2027"); expect(note.text).toContain("4 May 2027 to 14 May 2027");
  });
  test("insurance to 12 May misses exactly 13 and 14 May", () => { expect(insured("2027-05-12")).toEqual(["2027-05-13", "2027-05-14"]); expect(samplePapers.filter((p) => p.id !== "passport" && missingDays(trip, p)!.length).map((p) => p.id)).toEqual(["insurance"]); });
  test("insurance to 13 May still misses the last day", () => { expect(insured("2027-05-13")).toEqual(["2027-05-14"]); expect(results(having("insurance", { end: "2027-05-13" })).insurance).toBe("fix"); });
  test.each(["2027-05-14", "2027-06-01"])("insurance to %s has no red days and is good", (end) => { expect(insured(end)).toEqual([]); expect(results(having("insurance", { end })).insurance).toBe("good"); });
  test("a missing insurance date is never good", () => { expect(insured("")).toBeNull(); expect(results(having("insurance", { end: "" })).insurance).toBe("unsure"); });
  test.each(["2020-01-01", "2027-02-28", "2027-05-13", "2027-08-13"])("a passport that expires %s is never good", (end) => expect(results(having("passport", { start: "2017-08-20", end })).passport).toBe("fix"));
  test("a passport valid exactly 3 months after return is good", () => expect(results(having("passport", { start: "2017-08-20", end: "2027-08-14" })).passport).toBe("good"));
});
test("days are grouped and named", () => {
  expect(runs(["2027-05-04", "2027-05-13", "2027-05-14"])).toEqual([["2027-05-04"], ["2027-05-13", "2027-05-14"]]);
  expect([["2027-05-13"], ["2027-05-13", "2027-05-14"], ["2027-05-04", "2027-05-05", "2027-05-06"], ["2027-04-30", "2027-05-01"]].map(sayDays)).toEqual(["13 May", "13 and 14 May", "4 to 6 May", "30 Apr and 1 May"]);
});
