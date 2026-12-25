import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { MotionProvider } from "@/components/ui/motion-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Hôm nay · Hanami", template: "%s · Hanami" },
  description: "Học tiếng Nhật mỗi ngày với hội thoại, thẻ từ và bài luyện N5.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <MotionProvider>{children}</MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
