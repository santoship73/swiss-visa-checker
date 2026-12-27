export const STEPS = ["Your trip", "Your checklist", "Upload", "Results", "What to fix"];
/** Where people are on the main path. */
export const Step = ({ n }: { n: 1 | 2 | 3 | 4 | 5 }) => <p className="step">Step {n} of {STEPS.length}<span aria-hidden>{STEPS.map((s, i) => <i key={s} className={i < n ? "on" : ""} />)}</span><b>{STEPS[n - 1]}</b></p>;
