import type { ChecklistItem } from "../shared/routes/switzerland-india-tourist";

type Name = ChecklistItem["type"] | "calendar" | "tick" | "arrow";
const page = "M7 3h7l4 4v14H7z M14 3v4h4";
/** Simple line pictures. They only decorate: the words next to them always say the same thing. */
const LINES: Record<Name, string> = {
  passport: "M6 3h12v18H6z M12 7.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M9.5 17h5", letter: "M3 6h18v12H3z m0 .5 9 7 9-7", insurance: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z m-3 8.5 2.2 2.2L15.5 10",
  flight: "M10.5 13.5 3 11l1.5-1.5 7 .5L16 5.5c1-1 2.5-1.5 3-1s0 2-1 3l-4.5 4.5.5 7L12.5 20.5z", hotel: "M3 19V6 M3 16h18v3 M21 16v-3a3 3 0 0 0-3-3h-8v6 M6.5 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
  payslip: `${page} M10 12h5 M10 16h5`, bank: "M3 9l9-5 9 5z M5 9v8 M10 9v8 M14 9v8 M19 9v8 M3 20h18", itr: `${page} M10 15l2 2 3.5-4`, business: "M4 8h16v11H4z M9 8V5h6v3 M4 13h16", income: "M4 20V11 M10 20V6 M16 20v-6 M3 20h18", studentId: "M3 6h18v12H3z M8 10a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M13 10.5h5 M13 14h5", unlisted: `${page} M10 13h5`,
  calendar: "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4", tick: "M4 5h16v14H4z M8 12l3 3 5-6", arrow: "M9 5l7 7-7 7",
};
export const Icon = ({ name }: { name: Name }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden focusable="false"><path d={LINES[name]} /></svg>;
