import { setupGoogle } from "@convex-dev/auth/methods/google/server";
import { setupConvexAuth } from "@convex-dev/auth/server";
import { components, internal } from "./_generated/api";
import { env } from "./_generated/server";

// Long enough for a slow upload. Signing out still works at once, because every request also checks the session.
const auth = setupConvexAuth({ component: components.auth, accessTokenTtlSeconds: 600 });
export const { signOut, refreshSession, isAuthenticated } = auth;
export const { startSignInWithGoogle, completeSignInWithGoogle } = setupGoogle(auth, {
  component: components.authGoogle,
  allowedRedirectOrigins: (env.SITE_URL ?? "http://localhost:5173").split(",").map((x) => x.trim()),
}).attachUserCallbacks({ createUser: internal.users.createUser, onSignIn: internal.users.onSignIn });
