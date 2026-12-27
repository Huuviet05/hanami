import { LanguageProvider } from "@/i18n/client";
import { getAdminLanguage } from "@/i18n/admin";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  return <LanguageProvider {...await getAdminLanguage()}>{children}</LanguageProvider>;
}
