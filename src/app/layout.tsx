import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { MotionProvider } from "@/components/ui/motion-provider";
import { getI18n, getLanguage } from "@/i18n/server";
import { LanguageProvider } from "@/i18n/client";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const tr = await getI18n();
  return {
    title: { default: tr("Hôm nay · Hanami"), template: "%s · Hanami" },
    description: tr("Học tiếng Nhật mỗi ngày với hội thoại, thẻ từ và bài luyện N5."),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const language = await getLanguage();
  return (
    <html lang={language.locale} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <LanguageProvider {...language}>
            <MotionProvider>{children}</MotionProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
