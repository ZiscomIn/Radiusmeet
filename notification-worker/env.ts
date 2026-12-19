/** Worker bindings. Secrets are set with `wrangler secret put` and never live in the repo. */
export type Env = {
  /** Firebase project id (var). */
  FIREBASE_PROJECT_ID: string;
  /** Secret: the Firebase service-account JSON key (Firestore + Identity Toolkit access). */
  FIREBASE_SA_JSON?: string;
  /** Secret: the Google Play service-account JSON key (task B4). Falls back to FIREBASE_SA_JSON. */
  PLAY_SA_JSON?: string;
  /** "on" = verify every purchase with Google Play. Anything else = trusted fallback (see play.ts). */
  PLAY_VERIFY?: string;
  PLAY_PACKAGE_NAME?: string;
  /** Tests only: a mock Play API base URL. Honoured only together with FIRESTORE_EMULATOR_HOST. */
  PLAY_API_BASE?: string;
  /** Tests only: "host:port" of the Firestore emulator (no service account needed). */
  FIRESTORE_EMULATOR_HOST?: string;
  /** Tests only: a JWKS JSON used to check test ID tokens. Honoured only with the emulator. */
  TEST_JWKS?: string;
  /** Optional Cloudflare rate limiting binding (free plan). In-memory limits are used as well. */
  RATE_LIMITER?: { limit(o: { key: string }): Promise<{ success: boolean }> };
};

export class ApiError extends Error {
  status: string;
  http: number;
  constructor(status: string, message: string, http = 400) {
    super(message);
    this.status = status;
    this.http = http;
  }
}

export const isEmulator = (env: Env) => Boolean(env.FIRESTORE_EMULATOR_HOST);
