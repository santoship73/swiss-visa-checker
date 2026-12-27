import "@fontsource-variable/figtree";
import "./style.css";

// `npm run build:sample` makes the public website: only the made-up sample, with none of the sign-in or upload code in it.
if (import.meta.env.VITE_SAMPLE_ONLY === "yes") void import("./sampleOnly");
else void import("./full");
