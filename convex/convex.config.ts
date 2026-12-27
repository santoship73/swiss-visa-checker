import { defineApp } from "convex/server";
import { v } from "convex/values";
import auth from "@convex-dev/auth/convex.config.js";
import authGoogle from "@convex-dev/auth/components/google/convex.config.js";
import staticHosting from "@convex-dev/static-hosting/convex.config";

const app = defineApp({
  env: {
    AUTH_GOOGLE_CLIENT_ID: v.string(),
    AUTH_GOOGLE_CLIENT_SECRET: v.string(),
    /** Where the website is; commas between several. Without it, only http://localhost:5173 can sign in. */
    SITE_URL: v.optional(v.string()),
    /** How long uploads are kept. Only set for testing; the default is 30 days. */
    KEEP_MINUTES: v.optional(v.string()),
    /** Uploads are refused unless this is "yes". The public sample leaves it out. */
    ALLOW_UPLOADS: v.optional(v.string()),
    /** Change the upload limits without changing the code. The usual ones are in shared/limits.ts. */
    PERSON_DAILY_UPLOADS: v.optional(v.string()),
    EVERYONE_DAILY_UPLOADS: v.optional(v.string()),
    MONTHLY_MB: v.optional(v.string()),
    /** "yes" lets the automatic tests make made-up accounts. Never set this on the live app. */
    ALLOW_TEST_ACCOUNTS: v.optional(v.string()),
  },
});
app.use(auth);
app.use(authGoogle, { httpPrefix: "/oauth/google", env: { CLIENT_ID: app.env.AUTH_GOOGLE_CLIENT_ID, CLIENT_SECRET: app.env.AUTH_GOOGLE_CLIENT_SECRET } });
app.use(staticHosting);
export default app;
