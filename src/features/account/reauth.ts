import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export const reauthCookieName = "hanami-reauth";
export const deleteLinkCookieName = "hanami-delete";
export const reauthTTL = 600;
export const deleteLinkTTL = 900;

export type ReauthPayload = {
  email: string;
  uid: string;
  idToken: string;
  issuedAt: number;
};

function deriveKey(secret: string) {
  return createHash("sha256").update("hanami-reauth-v1\n" + secret).digest();
}

export function sealReauth(secret: string, payload: Omit<ReauthPayload, "issuedAt">, now = Date.now()) {
  const key = deriveKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = JSON.stringify({ ...payload, issuedAt: now });
  const encrypted = Buffer.concat([cipher.update(body, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function unsealReauth(
  secret: string,
  token: string,
  now = Date.now(),
  maxAgeSeconds = reauthTTL,
): ReauthPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const data = Buffer.from(dataB64, "base64url");
    if (iv.length !== 12 || tag.length !== 16 || !data.length) return null;
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(secret), iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(plain) as Partial<ReauthPayload>;
    if (
      typeof parsed.email !== "string" ||
      typeof parsed.uid !== "string" ||
      typeof parsed.idToken !== "string" ||
      typeof parsed.issuedAt !== "number"
    )
      return null;
    const age = now - parsed.issuedAt;
    if (!(age >= 0 && age < maxAgeSeconds * 1000)) return null;
    return {
      email: parsed.email,
      uid: parsed.uid,
      idToken: parsed.idToken,
      issuedAt: parsed.issuedAt,
    };
  } catch {
    return null;
  }
}
