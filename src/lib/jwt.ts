import { SignJWT, jwtVerify } from "jose";

/** Name of the HTTPOnly cookie that carries the signed JWT. */
export const JWT_COOKIE = "studiospace_token";

const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  image?: string;
}

function getSecret(): Uint8Array {
  return new TextEncoder().encode(
    process.env.JWT_SECRET || "studiospace-dev-jwt-secret-change-me",
  );
}

/** Sign a short-lived JWT identifying the user. */
export async function signToken(user: AuthUser): Promise<string> {
  return new SignJWT({
    email: user.email,
    name: user.name,
    image: user.image ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuer("studiospace")
    .setAudience("studiospace-client")
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecret());
}

/** Verify a JWT. Returns null when missing/expired/tampered. */
export async function verifyToken(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      issuer: "studiospace",
      audience: "studiospace-client",
    });

    if (!payload.sub || typeof payload.email !== "string") return null;

    return {
      id: payload.sub,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : "",
      image: typeof payload.image === "string" ? payload.image : undefined,
    };
  } catch {
    return null;
  }
}

function secureFlag(): string {
  return process.env.NODE_ENV === "production" ? "; Secure" : "";
}

/** Build the `Set-Cookie` value that stores the JWT as HTTPOnly. */
export function buildAuthCookie(token: string): string {
  return `${JWT_COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE_SECONDS}; HttpOnly; SameSite=Lax${secureFlag()}`;
}

/** Build the `Set-Cookie` value that clears the JWT cookie. */
export function buildClearCookie(): string {
  return `${JWT_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secureFlag()}`;
}

/** Parse a `Cookie` request header into a key/value map. */
export function parseCookies(header?: string): Record<string, string> {
  const jar: Record<string, string> = {};
  if (!header) return jar;

  for (const pair of header.split(";")) {
    const idx = pair.indexOf("=");
    if (idx < 1) continue;
    const key = pair.slice(0, idx).trim();
    const value = pair.slice(idx + 1).trim();
    if (key) jar[key] = decodeURIComponent(value);
  }
  return jar;
}
