/** The reason behind a "good" result, and what the traveller still has to check. */
export const WhyGood = ({ checked, yourself }: { checked: string[]; yourself: string[] }) => (
  <div className="why">
    <h3>What we checked</h3><ul className="ticked">{checked.map((c) => <li key={c}>{c}</li>)}</ul>
    <h3>Check these yourself</h3><ul>{yourself.map((c) => <li key={c}>{c}</li>)}</ul>
  </div>
);
