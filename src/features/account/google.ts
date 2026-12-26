import { z } from "zod";
import { seal, unseal } from "./expiry";

export const googleCookie = "hanami-google";
export const googleCallback = "/auth/google/callback";
export const googleEnabled = () => process.env.ENABLE_GOOGLE_SIGN_IN === "1";

const authorization = z.object({
  providerId: z.literal("google.com"),
  authUri: z.url(),
  sessionId: z.string().min(1).max(1024),
});

export function googleChallenge(payload: unknown, origin: string, secret: string) {
  const parsed = authorization.safeParse(payload);
  if (!parsed.success) return null;
  const url = new URL(parsed.data.authUri);
  const params = url.searchParams;
  const state = params.get("state");
  if (
    url.origin !== "https://accounts.google.com" || url.username || url.password ||
    !["/o/oauth2/auth", "/o/oauth2/v2/auth"].includes(url.pathname) ||
    params.get("redirect_uri") !== origin + googleCallback ||
    params.get("response_type") !== "code" || !state || state.length > 2048
  ) return null;
  return { url: url.href, challenge: seal(secret, "google:" + state, parsed.data.sessionId) };
}

export function readGoogleCallback(params: URLSearchParams, challenge: string | undefined, origin: string, secret: string) {
  const state = params.get("state");
  if (!challenge || !state || state.length > 2048 || params.getAll("state").length !== 1) return null;
  const sessionId = unseal(secret, "google:" + state, challenge);
  if (!sessionId) return null;
  if (params.has("error")) return params.get("error") === "access_denied" ? "cancelled" : "failed";
  const code = params.get("code");
  if (!code || code.length > 4096 || params.getAll("code").length !== 1) return null;
  // Only pass the authorization code and bound state, never browser-supplied identity or tokens.
  const url = new URL(googleCallback, origin);
  url.search = new URLSearchParams({ state, code }).toString();
  return { requestUri: url.href, sessionId };
}
