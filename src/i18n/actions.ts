"use server";

import { cookies } from "next/headers";
import { isLocale, languageCookie, type Locale } from "./messages";

export async function changeLanguage(locale: Locale) {
  if (!isLocale(locale)) throw new Error("Unsupported language");
  (await cookies()).set(languageCookie, locale, {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    maxAge: 365 * 86_400,
  });
}
