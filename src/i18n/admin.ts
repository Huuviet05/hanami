import "server-only";
import { cache } from "react";
import { getLanguage, getI18n } from "./server";
import { translator, type Messages } from "./messages";
import en from "./admin-en.json";
import ja from "./admin-ja.json";

export const getAdminLanguage = cache(async () => {
  const { locale } = await getLanguage();
  const messages: Messages = locale === "en" ? en : locale === "ja" ? ja : {};
  return { locale, messages };
});

export const getAdminI18n = cache(async () => {
  const { locale, messages } = await getAdminLanguage();
  return translator(locale, messages, await getI18n());
});
