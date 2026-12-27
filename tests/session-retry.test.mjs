import test from "node:test";
import assert from "node:assert/strict";
import { isTransientFetchError, retryTransientRead } from "../src/features/account/session-retry.ts";

test("isTransientFetchError phân biệt lỗi mạng/timeout tạm thời với lỗi Postgres/PostgREST", () => {
  assert.equal(isTransientFetchError(null), false);
  assert.equal(isTransientFetchError(undefined), false);
  assert.equal(
    isTransientFetchError({ message: "TypeError: fetch failed", details: "ConnectTimeoutError", code: "" }),
    true,
  );
  assert.equal(
    isTransientFetchError({ message: "TimeoutError: The operation was aborted due to timeout", code: "" }),
    true,
  );
  assert.equal(isTransientFetchError({ message: "fetch failed", code: "PGRST301" }), false);
  assert.equal(isTransientFetchError({ message: "permission denied", code: "42501" }), false);
  assert.equal(isTransientFetchError({ message: "custom error", code: "P0001" }), false);
});

test("retryTransientRead thử lại 1 lần khi gặp lỗi mạng tạm thời và trả về dữ liệu phục hồi", async () => {
  let calls = 0;
  const result = await retryTransientRead(
    async (signal) => {
      assert.ok(signal instanceof AbortSignal);
      calls++;
      if (calls === 1) {
        return { data: null, error: { message: "TypeError: fetch failed", details: "ECONNRESET", code: "" } };
      }
      return { data: { id: "ok" }, error: null };
    },
    { timeoutMs: 2000, delayMs: 1, attempts: 2 },
  );
  assert.equal(calls, 2);
  assert.equal(result.error, null);
  assert.deepEqual(result.data, { id: "ok" });
});

test("retryTransientRead dừng sau đúng số lần tối đa khi lỗi tạm thời kéo dài", async () => {
  let calls = 0;
  const result = await retryTransientRead(
    async () => {
      calls++;
      return {
        data: null,
        error: { message: "TimeoutError: The operation was aborted due to timeout", code: "" },
      };
    },
    { timeoutMs: 2000, delayMs: 1, attempts: 2 },
  );
  assert.equal(calls, 2);
  assert.ok(result.error);
});

test("retryTransientRead không thử lại khi gặp lỗi PostgREST/SQL có mã lỗi", async () => {
  let calls = 0;
  const result = await retryTransientRead(
    async () => {
      calls++;
      return { data: null, error: { message: "JWT expired", code: "PGRST301" } };
    },
    { timeoutMs: 2000, delayMs: 1, attempts: 2 },
  );
  assert.equal(calls, 1);
  assert.equal(result.error?.code, "PGRST301");
});
