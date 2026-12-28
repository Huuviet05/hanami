import assert from "node:assert/strict";
import test from "node:test";
import { authInbox, openEmulatorEmail } from "./fixtures/auth-emulator.ts";

const recipient = "other@example.invalid";
const token = "test-code-not-for-logs";
const target = "http://127.0.0.1:3210/auth/callback?state=per-email";
const action = new URL("http://127.0.0.1:9099/emulator/action");
action.search = new URLSearchParams({ mode: "signIn", oobCode: token, continueUrl: target });
const redirect = target + "&mode=signIn&oobCode=" + token;

function emailPage({ location = redirect, status = 303, fault, navigate } = {}) {
  const gets = [], visits = [];
  const email = { email: recipient, requestType: "EMAIL_SIGNIN", oobLink: action.href };
  const page = {
    request: {
      async get(url, options) {
        gets.push(url);
        assert.equal(options.maxRedirects, 0);
        if (url === authInbox) return {
          status: () => 200,
          json: async () => ({ oobCodes: [
            email,
            { ...email, email: "test@example.invalid", oobLink: "" },
            { ...email, requestType: "PASSWORD_RESET", oobLink: "" },
          ] }),
          dispose: async () => {},
        };
        fault?.();
        return { status: () => status, headers: () => ({ location }), dispose: async () => {} };
      },
    },
    async goto(url) {
      visits.push(url);
      if (new URL(url).port === "9099") throw Error("net::ERR_CONNECTION_REFUSED");
      navigate?.();
    },
  };
  return { page, gets, visits };
}

test("Firebase email · read the right inbox entry and use the browser only for the Hanami callback", async () => {
  const { page, gets, visits } = emailPage();
  const replay = await openEmulatorEmail(page, recipient, "login");
  assert.deepEqual(gets, [authInbox, action.href]);
  assert.deepEqual(visits, [redirect]);
  await replay();
  assert.deepEqual(gets, [authInbox, action.href, action.href]);
  assert.deepEqual(visits, [redirect, redirect]);
});

test("Firebase email · temporary refusal retries only the local read before any navigation", async t => {
  const warn = t.mock.method(console, "warn", () => {});
  let attempts = 0;
  const { page, gets, visits } = emailPage({ fault() {
    if (!attempts++) throw Error("connect ECONNREFUSED " + action.href);
  } });
  await openEmulatorEmail(page, recipient, "login");
  assert.deepEqual(gets, [authInbox, action.href, action.href]);
  assert.deepEqual(visits, [redirect]);
  assert.equal(warn.mock.callCount(), 1);
  assert.ok(!warn.mock.calls[0].arguments.join(" ").includes(token));
});

test("Firebase email · reject HTTP errors and mismatched redirects without redeeming a code", async () => {
  for (const response of [
    { status: 500 },
    { location: redirect.replace("127.0.0.1", "example.invalid") },
    { location: redirect.replace("auth/callback", "other") },
    { location: redirect.replace("per-email", "wrong") },
    { location: redirect.replace(token, "other-code") },
    { location: redirect + "&intent=delete" },
  ]) {
    const { page, gets, visits } = emailPage(response);
    await assert.rejects(openEmulatorEmail(page, recipient, "login"), error =>
      /Auth Emulator action HTTP 500|Unexpected Firebase|Firebase redirect/.test(error.message) &&
      !error.message.includes(token));
    assert.deepEqual(gets, [authInbox, action.href]);
    assert.deepEqual(visits, []);
  }
  const { page, gets } = emailPage();
  await assert.rejects(openEmulatorEmail(page, recipient, "delete"), /intent/);
  assert.deepEqual(gets, [authInbox]);
});

test("Firebase email · never retry the one-time callback or expose its URL on failure", async () => {
  const { page, visits } = emailPage({ navigate() { throw Error("ECONNREFUSED " + redirect); } });
  await assert.rejects(openEmulatorEmail(page, recipient, "login"), error =>
    error.message.includes("3210") && !error.message.includes(token));
  assert.deepEqual(visits, [redirect]);
});
