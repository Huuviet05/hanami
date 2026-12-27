import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "./database";

export const sessionName = "hanami-session";
export const loginName = "hanami-login";
export function settings() {
  const {
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: key,
    APP_ORIGIN: origin,
    LOGIN_SECRET: secret,
    DB_SESSION_KEY: issuer,
    FIREBASE_WEB_API_KEY: firebaseKey,
    FIREBASE_PROJECT_ID: firebaseProject,
  } = process.env;
  if (
    !url ||
    !key ||
    !origin ||
    !secret ||
    secret.length < 32 ||
    !issuer ||
    issuer.length < 32 ||
    !firebaseKey ||
    !firebaseProject
  )
    return null;
  return { url, key, origin: new URL(origin).origin, secret, issuer, firebaseKey, firebaseProject };
}
export type Settings = NonNullable<ReturnType<typeof settings>>;
export function cookieOptions(config: Settings, maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: config.origin.startsWith("https:"),
    maxAge,
  };
}
export function client(config: Settings, token?: string, storageHeaders: Record<string, string> = {}) {
  return createClient<Database>(config.url, config.key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: {
      headers: token ? { "x-hanami-session": token } : storageHeaders,
      fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }),
    },
  });
}
export async function serverDb() {
  const config = settings();
  if (!config) return null;
  const token = (await cookies()).get(sessionName)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return client(config, token);
}
