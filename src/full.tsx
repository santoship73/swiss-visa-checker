import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { api } from "../convex/_generated/api";
import { App } from "./App";
import { convexUrl } from "./lib";

const convex = new ConvexReactClient(convexUrl), { refreshSession, signOut, isAuthenticated } = api.auth;
createRoot(document.getElementById("root")!).render(<StrictMode><ConvexAuthProvider client={convex} api={{ refreshSession, signOut, isAuthenticated }}><App /></ConvexAuthProvider></StrictMode>);
