/** Firebase ID token check (Google's public keys, jose). */
import { createLocalJWKSet, createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { ApiError, isEmulator, type Env } from "./env.ts";

const GOOGLE_JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let remote: JWTVerifyGetKey | null = null;

export type Caller = { uid: string; email: string; emailVerified: boolean; admin: boolean };

function keySet(env: Env): JWTVerifyGetKey {
  // Test keys only ever work against the emulator (never against real data).
  if (env.TEST_JWKS && isEmulator(env)) return createLocalJWKSet(JSON.parse(env.TEST_JWKS));
  remote ??= createRemoteJWKSet(new URL(GOOGLE_JWKS), { cacheMaxAge: 6 * 60 * 60 * 1000 });
  return remote;
}

export async function verifyIdToken(env: Env, authHeader: string | null): Promise<Caller> {
  const m = /^Bearer\s+(.+)$/i.exec(authHeader ?? "");
  if (!m) throw new ApiError("unauthenticated", "Sign in first.", 401);
  try {
    const { payload } = await jwtVerify(m[1]!, keySet(env), {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
      audience: env.FIREBASE_PROJECT_ID,
      algorithms: ["RS256"],
      clockTolerance: 30,
    });
    const uid = typeof payload.sub === "string" ? payload.sub : "";
    if (!uid || uid.length > 128) throw new Error("no sub");
    if (typeof payload.auth_time === "number" && payload.auth_time > Date.now() / 1000 + 30) throw new Error("auth_time");
    return {
      uid,
      email: typeof payload.email === "string" ? payload.email : "",
      emailVerified: payload.email_verified === true,
      admin: payload.admin === true,
    };
  } catch {
    throw new ApiError("unauthenticated", "Invalid or expired sign-in. Sign in again.", 401);
  }
}
