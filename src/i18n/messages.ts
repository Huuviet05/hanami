export const languages = { vi: "Tiếng Việt", en: "English", ja: "日本語" } as const;
export type Locale = keyof typeof languages;
export const languageCookie = "hanami-language";
export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && Object.hasOwn(languages, value);

export type Messages = Readonly<Record<string, string>>;

// The original Vietnamese UI copy is also the fallback. Interpolate only
// after looking up the template so lesson content never becomes a key.
export function translator(locale: Locale, messages: Messages, fallback?: (key: string) => string) {
  const tr = (key: string, ...values: (string | number | undefined | null)[]) => {
    const message = Object.hasOwn(messages, key) ? messages[key] : fallback?.(key) ?? key;
    return values.length
      ? message.replace(/\{(\d+)\}/g, (_, i) => String(values[Number(i)] ?? ""))
      : message;
  };
  const cards = (count: number) => count === 1 ? tr("1 thẻ") : tr("{0} thẻ", count);
  const duration = (text: string) => locale === "vi" ? text : text.replace(
    /(\d+(?:\.\d+)?) (giây|phút|giờ|ngày)|([0-9]+)s\b/g,
    (_, amount, unit, seconds) =>
      locale === "en" && unit === "ngày" && Number(amount) === 1 ? tr("1 ngày") :
      (amount ?? seconds) + (locale === "ja" ? "" : " ") + tr(unit ?? "giây"),
  );
  const section = (text: string) => text.split(" · ").map(part => {
    const match = /^(Bài|Tổng hợp) (\d+)$/.exec(part);
    return match ? tr(match[1] + " {0}", match[2]) : part === "Tổng hợp" ? tr(part) : part;
  }).join(" · ");
  const step = (label: string) => tr(locale !== "vi" && label === "Kiểm tra" ? "Kiểm tra cuối bài" : label);
  return Object.assign(tr, { locale, cards, duration, section, step });
}
