import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { isLocale, languageCookie, translator, type Messages } from "./messages";
import en from "./en.json";
import ja from "./ja.json";

export const getLanguage = cache(async () => {
  const value = (await cookies()).get(languageCookie)?.value;
  const locale = isLocale(value) ? value : "vi" as const;
  const messages: Messages = locale === "en" ? en : locale === "ja" ? ja : {};
  return { locale, messages };
});

export const getI18n = cache(async () => {
  const { locale, messages } = await getLanguage();
  return translator(locale, messages);
});
