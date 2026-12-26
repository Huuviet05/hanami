import assert from "node:assert/strict";
import { test } from "node:test";
import { googleChallenge, readGoogleCallback } from "../src/features/account/google.ts";
import { linkTTL, seal } from "../src/features/account/expiry.ts";

const origin = "https://hanami.test";
const secret = "only-for-tests".repeat(4);
const state = "opaque/state+with=space and punctuation";
const authUrl = new URL("https://accounts.google.com/o/oauth2/auth");
authUrl.search = new URLSearchParams({ state, redirect_uri: origin + "/auth/google/callback", response_type: "code" });
const payload = { authUri: authUrl.href, providerId: "google.com", sessionId: "firebase-session" };
const challenge = googleChallenge(payload, origin, secret).challenge;
const read = (query, cookie = challenge) => readGoogleCallback(new URLSearchParams(query), cookie, origin, secret);

test("Google chỉ mở đúng máy chủ, callback và luồng mã do Firebase trả về", () => {
  for (const authUri of [
    authUrl.href.replace("https:", "http:"),
    authUrl.href.replace("google.com", "google.com.example.org"),
    authUrl.href.replace("response_type=code", "response_type=token"),
    authUrl.href.replace("hanami.test", "other.test"),
  ]) assert.equal(googleChallenge({ ...payload, authUri }, origin, secret), null);
  assert.equal(googleChallenge({ ...payload, providerId: "other" }, origin, secret), null);
  assert.equal(googleChallenge(null, origin, secret), null);
});

test("Google chỉ chuyển mã và state đã ràng buộc với trình duyệt sang Firebase", () => {
  const code = "4/one+time";
  const result = read({ code, state, email: "wrong@example.org", id_token: "discard", role: "admin" });
  assert.equal(result.sessionId, payload.sessionId);
  const url = new URL(result.requestUri);
  assert.equal(url.origin + url.pathname, origin + "/auth/google/callback");
  assert.deepEqual(Object.fromEntries(url.searchParams), { state, code });
});

test("Không nhận state sai, tham số lặp, cookie email hay yêu cầu đã quá 15 phút", () => {
  const params = { state, code: "ok" };
  assert.equal(read({ ...params, state: "old" }), null);
  assert.equal(read(params, ""), null);
  assert.equal(read(params, seal(secret, state, "other@example.org")), null);
  assert.equal(read(params, seal(secret, "google:" + state, "expired", Date.now() - linkTTL * 1000)), null);
  for (const pair of [["state", state], ["code", "other"]])
    assert.equal(read([...Object.entries(params), pair]), null);
  assert.equal(read({ state, error: "access_denied" }), "cancelled");
  assert.equal(read({ state, error: "provider_error" }), "failed");
});
