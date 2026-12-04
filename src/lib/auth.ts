import "./env.js";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { getDbSync } from "./mongodb.js";

const trustedOrigins = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  process.env.CLIENT_URL || "",
  process.env.BETTER_AUTH_URL || "",
].filter(Boolean);

export const auth = betterAuth({
  database: mongodbAdapter(getDbSync()),
  secret: process.env.BETTER_AUTH_SECRET || "studiospace-dev-secret-change-me",
  // The auth server is reached through the Next.js rewrite proxy, so its
  // public base URL is the CLIENT origin. This makes Google's redirect_uri
  // and the session cookie land on the client origin (same-origin).
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    },
  },
});

export type AuthUserRecord = {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
};
