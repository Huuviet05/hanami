"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { translator, type Locale, type Messages } from "./messages";

const LanguageContext = createContext(translator("vi", {}));

export function LanguageProvider({ locale, messages, children }: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  const parent = useContext(LanguageContext);
  const tr = useMemo(() => translator(locale, messages, parent), [locale, messages, parent]);
  return <LanguageContext.Provider value={tr}>{children}</LanguageContext.Provider>;
}

export const useI18n = () => useContext(LanguageContext);
