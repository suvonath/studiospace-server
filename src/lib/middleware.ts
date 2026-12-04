import type { Request, Response, NextFunction } from "express";
import { auth, type AuthUserRecord } from "./auth.js";
import { fromNodeHeaders } from "better-auth/node";
import {
  JWT_COOKIE,
  buildAuthCookie,
  parseCookies,
  signToken,
  verifyToken,
  type AuthUser,
} from "./jwt.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function toAuthUser(user: AuthUserRecord): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? "",
    image: user.image ?? undefined,
  };
}

/**
 * Resolve the current user without blocking the request.
 *
 * Order: signed JWT cookie first, then a BetterAuth session cookie. The
 * fallback exists because the Google OAuth callback lands on the client
 * origin and only establishes a BetterAuth session — the JWT is minted on
 * the very next request.
 *
 * Returns the user (and sets the JWT cookie when it had to be minted) or null.
 */
export async function resolveUser(
  req: Request,
  res: Response,
): Promise<AuthUser | null> {
  const jar = parseCookies(req.headers.cookie);

  if (jar[JWT_COOKIE]) {
    const user = await verifyToken(jar[JWT_COOKIE]);
    if (user) return user;
  }

  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (session?.user) {
      const user = toAuthUser(session.user);
      const token = await signToken(user);
      res.append("Set-Cookie", buildAuthCookie(token));
      return user;
    }
  } catch {
    // No usable session — fall through to "unauthenticated".
  }

  return null;
}

/**
 * Challenge 1 — every mutation (POST / PUT / PATCH / DELETE) must present the
 * signed JWT held in an HTTPOnly cookie. Missing, expired or tampered token
 * => 401. No redirect to /login, no silent failure.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await resolveUser(req, res);

    if (!user) {
      res.status(401).json({
        success: false,
        message: "You must be signed in to perform this action",
      });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("requireAuth failed:", error);
    res.status(401).json({
      success: false,
      message: "You must be signed in to perform this action",
    });
  }
}

/** Guard handler for routes that need a signed-in user. Narrows `req.user`. */
export function requireUser(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      message: "You must be signed in to perform this action",
    });
    return;
  }
  next();
}
