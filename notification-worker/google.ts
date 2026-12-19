/** Google OAuth access tokens from a service-account key (JWT bearer grant, RS256 via jose). */
import { SignJWT, importPKCS8 } from "jose";

type ServiceAccount = { client_email: string; private_key: string; project_id?: string };
const cache = new Map<string, { token: string; exp: number }>();

export function parseServiceAccount(json: string | undefined): ServiceAccount {
  if (!json) throw new Error("Service account key missing (wrangler secret put FIREBASE_SA_JSON)");
  const sa = JSON.parse(json) as ServiceAccount;
  if (!sa.client_email || !sa.private_key) throw new Error("Service account key is not valid JSON key");
  return sa;
}

export async function accessToken(saJson: string | undefined, scope: string): Promise<string> {
  const sa = parseServiceAccount(saJson);
  const key = `${sa.client_email}|${scope}`;
  const hit = cache.get(key);
  const now = Math.floor(Date.now() / 1000);
  if (hit && hit.exp - 60 > now) return hit.token;
  const pk = await importPKCS8(sa.private_key, "RS256");
  const assertion = await new SignJWT({ scope })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(pk);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!res.ok) throw new Error(`OAuth token failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cache.set(key, { token: j.access_token, exp: now + (j.expires_in || 3600) });
  return j.access_token;
}
