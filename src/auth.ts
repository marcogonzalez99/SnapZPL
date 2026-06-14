import NextAuth, { type NextAuthConfig } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";

// Minimal Auth.js v5 setup: Prisma adapter + database sessions. Providers are
// added conditionally so the app boots even before you've added OAuth creds.
// Auth.js reads the AUTH_<PROVIDER>_ID / _SECRET env vars automatically.
//
// TODO (see README): add a `session` callback to expose the user id, and an
// `events.createUser` hook to auto-create the user's Workspace.
const providers: NextAuthConfig["providers"] = [];
if (process.env.AUTH_GITHUB_ID) providers.push(GitHub);
if (process.env.AUTH_GOOGLE_ID) providers.push(Google);

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  providers,
});
