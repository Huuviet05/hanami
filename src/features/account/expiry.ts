import { createHmac, timingSafeEqual } from "node:crypto";

export const linkTTL = 900;

function sign(secret: string, name: string, value: string) {
  return createHmac("sha256", secret)
    .update(name + "\n" + value)
    .digest("base64url");
}

// Bind the timestamp to the email and state used by the Firebase request.
export function seal(secret: string, name: string, value: string, now = Date.now()) {
  const body = now + "." + value;
  return sign(secret, name, body) + "." + body;
}
export function unseal(secret: string, name: string, value: string, now = Date.now()) {
  const [mac, issued, ...rest] = value.split(".");
  const age = now - Number(issued);
  if (!rest.length || !(age >= 0 && age < linkTTL * 1000)) return null;
  const expected = Buffer.from(sign(secret, name, value.slice(mac.length + 1)));
  const actual = Buffer.from(mac);
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? rest.join(".") : null;
}
