import { I18nProvider } from "@/lib/i18n/provider";
import { getI18n } from "@/lib/i18n/server";

// Unlike the other public pages (LocalizedLayout), the split login puts its
// language toggle inside the form panel, so it only needs the provider.
export default async function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale } = await getI18n();
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}
