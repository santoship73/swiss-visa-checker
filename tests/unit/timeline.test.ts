import { describe, expect, test } from "vitest";
import { readDetails } from "../../shared/checker/extract";
import { checkAll, type DocInput } from "../../shared/checker/rules";
import { nightsWithout, staysOf } from "../../shared/checker/timeline";
import type { DocType, Fields } from "../../shared/checker/types";
import { itemsFor } from "../../shared/routes/switzerland-india-tourist";
import { passportText } from "./passport";

const trip = { departDate: "2027-05-10", returnDate: "2027-05-20", workStatus: "employed" as const };
const paper = (itemId: DocType, text: string, corrections: Fields = {}): DocInput => ({ itemId, reading: readDetails(itemId, [text]).dmy, corrections, text: itemId === "passport" ? "" : text });
const check = (d: DocInput) => checkAll(itemsFor("employed"), [paper("passport", passportText()), d], trip, "2026-12-25").get(d.itemId)!;
const read = (type: DocType, text: string) => readDetails(type, [text]).dmy.fields;
const N = "Ananya Vermatest";
const letter = (dates: string) => `MADEUP TECH PRIVATE LIMITED\nTo whom it may concern\nThis is to certify that Ms ${N} has worked with us as Senior Analyst since 03 June 2019.\nWe have no objection to the planned trip to Switzerland ${dates} for tourism.\nYours sincerely, Human Resources`;
const flight = (a = "10 May 2027", b = "20 May 2027", extra = "", name = N) => `FLIGHT RESERVATION\nBooking reference: MADEUP\n${extra}\nPassenger: ${name}\n${a}  Bengaluru to Zurich  Departure 02:10  Arrival 08:30\n${b}  Zurich to Bengaluru  Departure 10:15`;
const hotel = (...stays: [string, string][]) => `HOTEL CONFIRMATION\nGuest name: ${N}\n${stays.map(([a, b]) => `Madeup Hotel, 1 room\nCheck-in: ${a}\nCheck-out: ${b}`).join("\n")}`;
const insurance = (a = "10 May 2027", b = "20 May 2027", cover = "EUR 50,000") => `TRAVEL INSURANCE CERTIFICATE\nBajaj Allianz General Insurance Co. Ltd\nInsured name: ${N}\nPolicy period: ${a} to ${b}\nMedical expenses sum insured: ${cover}\nValid in: Schengen countries\nCovers medical repatriation, urgent medical attention and emergency hospital treatment`;

describe("reading travel dates", () => {
  test.each(["from 10 May 2027 to 20 May 2027", "from 10 May to 20 May 2027", "from 10 to 20 May 2027", "from 10th to 20th May 2027", "between 10/05/2027 and 20/05/2027", "(10 May 2027 - 20 May 2027)"])("letter: %s", (d) =>
    expect(read("letter", letter(d))).toMatchObject({ start: "2027-05-10", end: "2027-05-20" }));
  test("the start of the job isn't the start of the leave", () => expect(read("letter", letter("from 10 May 2027 to 20 May 2027").replace("since 03 June 2019", "from 03 June 2019 to 01 December 2026"))).toMatchObject({ start: "2027-05-10", end: "2027-05-20" }));
  test("a letter with no clear dates isn't guessed", () => expect(read("letter", letter("in May 2027")).start).toBeUndefined());
  test("booking and arrival dates aren't travel dates", () => expect(read("flight", flight("10 May 2027", "20 May 2027", "Booked on 12 Dec 2026") + "  Arrival 21 May 2027")).toMatchObject({ start: "2027-05-10", end: "2027-05-20" }));
});

describe("tax returns: only the ITR-V or Acknowledgement counts", () => {
  const flags = (...p: string[]) => readDetails("itr", p).dmy.flags.filter((f) => f.startsWith("itr")), name = "Name: ANANYA VERMATEST PAN total income";
  const ack = (y: string) => `INDIAN INCOME TAX RETURN ACKNOWLEDGEMENT\n[Where the data of the Return of Income in Form ITR-1 (SAHAJ), ITR-2 filed and verified]\nAssessment Year ${y}\n${name}`, itrv = (y: string) => `FORM ITR-V\nINDIAN INCOME TAX RETURN VERIFICATION FORM\nAssessment Year ${y}\n${name}`, full = (y: string) => `INDIAN INCOME TAX RETURN ITR-2\nAssessment Year: ${y}\nPart A General\nSchedule S\nVerification\nAcknowledgement number of original return\n${name}`;
  test.each([
    ["two acknowledgements", [ack("2025-26"), ack("2026-27")], []], ["two ITR-Vs", [itrv("2025-26"), itrv("2026-27")], []], ["one of each", [ack("2025-26"), itrv("2026-27")], []],
    ["two full forms", [full("2025-26"), full("2026-27")], ["itrFullForm"]], ["one acknowledgement, one full form", [ack("2025-26"), full("2026-27")], ["itrFullForm"]],
    ["full form with its own acknowledgement", [ack("2025-26"), ack("2026-27"), full("2026-27")], []], ["neither", [`Income tax\nAssessment Year 2025-26\n${name}`], ["itrUnproven"]],
  ] as const)("%s", (_, p, want) => expect(flags(...p)).toEqual([...want]));
});

describe("policy dates", () => {
  const p = (x: string) => { const r = readDetails("insurance", [`TRAVEL INSURANCE CERTIFICATE\nInsured name: ${N}\n${x}\nMedical expenses sum insured: EUR 50,000`]).dmy; return r.flags.includes("datesConflict") ? "conflict" : r.fields.end; };
  test.each([
    ["Policy period: 04 May 2027 to 12 May 2027", "2027-05-12"], ["Start date: 04 May 2027\nEnd date: 12 May 2027", "2027-05-12"], ["Valid from 04 May 2027\nValid until 12 May 2027", "2027-05-12"],
    ["Date of issue: 01 Mar 2027\nPeriod of insurance: 04 May 2027 to 12 May 2027", "2027-05-12"], ["Policy period: 04 May 2027 to 12 May 2027\nTravel dates: 04 May 2027 to 14 May 2027", "2027-05-12"],
    ["Policy period: 04 May 2027 to 12 May 2027\nCover: 04 May 2027 to 14 May 2027", "conflict"], ["Policy period: 04 May 2027 to 12 May 2027\nExpiry date: 14 May 2027", "conflict"], ["Policy period: 04 May 2027 to", undefined], ["Policy period: not stated", undefined],
  ])("%s", (x, want) => expect(p(x)).toBe(want));
});

describe("one matching set", () => {
  test.each<[DocType, string]>([["letter", letter("from 10 May 2027 to 20 May 2027")], ["flight", flight()], ["hotel", hotel(["10 May 2027", "20 May 2027"])], ["insurance", insurance()]])("%s is good", (t, x) => expect(check(paper(t, x))).toEqual({ result: "good", notes: [] }));
});

describe("cross-checks", () => {
  test("insurance ending 2 days early needs fixing, with both values and the rule", () => {
    const { result, notes: [n] } = check(paper("insurance", insurance("10 May 2027", "18 May 2027")));
    expect(result).toBe("fix"); expect(n.short).toBe("The insurance doesn't cover 19 and 20 May.");
    expect(n.values).toEqual([{ label: "Trip", value: "10 May 2027 to 20 May 2027" }, { label: "Insurance", value: "10 May 2027 to 18 May 2027" }]); expect(n.rule).toContain("entire stay");
  });
  test("typing a new insurance date clears the missing days, but only a new policy makes it good", () => {
    expect(check(paper("insurance", insurance("10 May 2027", "18 May 2027"), { end: "2027-05-20" })).result).toBe("unsure");
    expect(check(paper("insurance", insurance("10 May 2027", "20 May 2027"))).result).toBe("good");
  });
  test("low cover needs fixing", () => expect(check(paper("insurance", insurance(undefined, undefined, "EUR 29,999")))).toMatchObject({ result: "fix", notes: [{ values: [{ value: "EUR 29,999" }, { value: "EUR 30,000" }] }] }));
  test.each(["from 11 May 2027 to 20 May 2027", "from 10 May 2027 to 19 May 2027", "from 09 May 2027 to 21 May 2027"])("letter %s needs fixing", (d) => expect(check(paper("letter", letter(d))).result).toBe("fix"));
  test("a letter without clear dates is not sure", () => expect(check(paper("letter", letter("in May 2027"))).result).toBe("unsure"));
  test("correcting a wrong letter date by typing can't make it good", () => expect(check(paper("letter", letter("from 11 May 2027 to 20 May 2027"), { start: "2027-05-10" })).result).toBe("unsure"));
  test("flights on other dates are not sure", () => expect(check(paper("flight", flight("10 May 2027", "19 May 2027"))).result).toBe("unsure"));
  test("a different name is not sure", () => { const v = check(paper("flight", flight(undefined, undefined, "", "Rohan Samplepur"))); expect(v.result).toBe("unsure"); expect(v.notes[0].values).toEqual([{ label: "Passport", value: "ANANYA VERMATEST" }, { label: "Flight reservation", value: "Rohan Samplepur" }]); });
  test("a night with no hotel is not sure, and named", () => {
    const v = check(paper("hotel", hotel(["10 May 2027", "14 May 2027"], ["15 May 2027", "20 May 2027"])));
    expect(v.result).toBe("unsure"); expect(v.notes[0].short).toBe("There's no hotel for the night of 14 May.");
    expect(check(paper("hotel", hotel(["11 May 2027", "20 May 2027"]))).notes[0].short).toContain("10 May");
  });
  test("two hotels back to back, or overlapping, cover every night", () => { for (const s of ["15 May 2027", "14 May 2027"]) expect(check(paper("hotel", hotel(["10 May 2027", "15 May 2027"], [s, "20 May 2027"]))).result).toBe("good"); });
  test("anything unreadable is not sure", () => { for (const t of ["flight", "hotel", "insurance", "letter"] as DocType[]) expect(check(paper(t, "?? ?? ??")).result).toBe("unsure"); });
});
test("nights and stays", () => {
  const t = { start: "2027-05-10", end: "2027-05-12" };
  expect(nightsWithout(t, [["2027-05-10", "2027-05-12"]])).toEqual([]); expect(nightsWithout(t, [])).toEqual(["2027-05-10", "2027-05-11"]); expect(nightsWithout({ start: t.start, end: t.start }, [])).toEqual([]);
  expect(staysOf(t, { ...t, end: "2027-05-13" }, ["2027-05-10/2027-05-12"])).toEqual([["2027-05-10", "2027-05-13"]]);
});
