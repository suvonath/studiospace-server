import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";
import {
  JWT_COOKIE,
  buildAuthCookie,
  buildClearCookie,
  parseCookies,
  signToken,
  verifyToken,
} from "../lib/jwt.js";
import { resolveUser, toAuthUser } from "../lib/middleware.js";
import type { AuthUser } from "../lib/jwt.js";

const router = Router();

/** Uppercase + lowercase + at least 6 characters (assignment rule). */
const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters")
  .regex(/[a-z]/, "Password must contain a lowercase letter")
  .regex(/[A-Z]/, "Password must contain an uppercase letter");

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(60, "Name must be 60 characters or fewer"),
  email: z.email("Enter a valid email address"),
  password: passwordSchema,
});

const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

/** Pull a human-readable message out of a BetterAuth APIError. */
function extractAuthError(error: unknown): string | null {
  if (error && typeof error === "object") {
    const err = error as { body?: { message?: string }; message?: string };
    if (typeof err.body?.message === "string" && err.body.message) {
      return err.body.message;
    }
    if (typeof err.message === "string" && err.message) {
      return err.message;
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return null;
}

function firstIssue(error: z.ZodError): { message: string; field?: string } {
  const issue = error.issues[0];
  return {
    message: issue?.message ?? "Please check the highlighted fields",
    field: typeof issue?.path[0] === "string" ? issue.path[0] : undefined,
  };
}

async function issueJwt(res: Response, user: AuthUser): Promise<void> {
  const token = await signToken(user);
  res.append("Set-Cookie", buildAuthCookie(token));
}

// POST /api/auth/register
router.post("/register", async (req: Request, res: Response) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const { message, field } = firstIssue(parsed.error);
      res.status(400).json({ success: false, message, field });
      return;
    }

    const { name, email, password } = parsed.data;

    const result = await auth.api.signUpEmail({
      body: { name, email, password },
      headers: fromNodeHeaders(req.headers),
    });

    const user = toAuthUser(result.user);
    await issueJwt(res, user);

    res.status(201).json({ success: true, user });
  } catch (error) {
    console.error("Register failed:", error);
    res.status(400).json({
      success: false,
      message: extractAuthError(error) ?? "Could not create your account",
    });
  }
});

// POST /api/auth/login
router.post("/login", async (req: Request, res: Response) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      const { message, field } = firstIssue(parsed.error);
      res.status(400).json({ success: false, message, field });
      return;
    }

    const { email, password } = parsed.data;

    const result = await auth.api.signInEmail({
      body: { email, password },
      headers: fromNodeHeaders(req.headers),
    });

    const user = toAuthUser(result.user);
    await issueJwt(res, user);

    res.status(200).json({ success: true, user });
  } catch (error) {
    console.error("Login failed:", error);
    res.status(401).json({
      success: false,
      message: extractAuthError(error) ?? "Incorrect email or password",
    });
  }
});

// POST /api/auth/logout
router.post("/logout", async (req: Request, res: Response) => {
  try {
    await auth.api.signOut({ headers: fromNodeHeaders(req.headers) });
  } catch {
    // Already signed out or no session — clearing our cookie is enough.
  }

  res.append("Set-Cookie", buildClearCookie());
  res.status(200).json({ success: true, message: "Signed out successfully" });
});

// GET /api/auth/me
// 200 with `user: null` when unauthenticated (this is a read, not a mutation).
router.get("/me", async (req: Request, res: Response) => {
  try {
    const user = await resolveUser(req, res);

    if (!user) {
      res.status(200).json({ success: true, user: null });
      return;
    }

    res.status(200).json({ success: true, user });
  } catch (error) {
    console.error("Get current user failed:", error);
    res.status(200).json({ success: true, user: null });
  }
});

// GET /api/auth/session — alias kept for convenience.
router.get("/session", async (req: Request, res: Response) => {
  const jar = parseCookies(req.headers.cookie);
  const token = jar[JWT_COOKIE];
  const user = token ? await verifyToken(token) : null;
  res.status(200).json({ success: true, user });
});

export default router;
