import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { LocaleLang } from "@/components/LocaleLang";
import { locales, type Locale, isLocale } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const messages = getMessages(locale);
  return {
    title: messages.meta.title,
    description: messages.meta.description,
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const messages = getMessages(locale);

  return (
    <div className="flex min-h-full flex-col overflow-x-clip bg-background" data-scroll-theme="theme-white">
      <LocaleLang locale={locale} />
      <Header locale={locale} messages={messages} />
      <main className="min-h-0 flex-1 bg-background">{children}</main>
      <Footer locale={locale} messages={messages} />
    </div>
  );
}
