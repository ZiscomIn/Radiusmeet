/**
 * Sign-out sequencing used by src/lib/auth/client.ts (template helper).
 * Kept as plain JS so it can be unit-tested without a bundler.
 */

/** Clear any prior session before starting OAuth. Bounded in the live preview. */
export async function runPreSignInSignOut({ livePreview, hasBearer, requestSignOut, clearToken }) {
  const req = Promise.resolve().then(requestSignOut).catch(() => {});
  if (livePreview) {
    await Promise.race([req, new Promise((r) => setTimeout(r, 1500))]);
  } else {
    await req;
  }
  if (hasBearer) clearToken();
}

/** Sign out, clear the preview token, then redirect. Rejects when deployed if the server fails. */
export async function runSignOut({ livePreview, hasBearer, requestSignOut, clearToken, redirect }) {
  try {
    await requestSignOut();
  } catch (err) {
    if (!livePreview) throw err;
  }
  if (hasBearer || livePreview) clearToken();
  redirect();
}
