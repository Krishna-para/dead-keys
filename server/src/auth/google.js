// Checks the "credential" the Sign in with Google button gives the browser: a token signed by Google
// that says which Google account signed in. We only trust it after Google's signature and our Client ID check out.
import { OAuth2Client } from 'google-auth-library';
import { HttpError } from '../utils/httpError.js';

/**
 * Returns verify(credential) -> { sub, email, picture }.
 * fake: for local testing only, accepts "fake:<id>:<email>" instead of a real Google token.
 */
export function createGoogleVerifier({ clientId, fake = false }) {
  const client = clientId ? new OAuth2Client(clientId) : null;
  return async function verify(credential) {
    if (typeof credential !== 'string' || credential.length > 5000) throw new HttpError(400, 'Missing Google credential');
    if (fake && credential.startsWith('fake:')) {
      const [, sub, email = `${sub}@example.com`] = credential.split(':');
      if (!/^[\w-]{1,40}$/.test(sub || '')) throw new HttpError(400, 'Bad test credential');
      return { sub: `fake-${sub}`, email, picture: null };
    }
    if (!client) throw new HttpError(503, 'Google sign-in is not set up on this server yet.');
    let payload;
    try {
      const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
      payload = ticket.getPayload();
    } catch {
      throw new HttpError(401, 'Google sign-in failed. Please try again.');
    }
    if (!payload?.sub) throw new HttpError(401, 'Google sign-in failed. Please try again.');
    return { sub: payload.sub, email: payload.email_verified ? payload.email : null, picture: payload.picture || null };
  };
}
