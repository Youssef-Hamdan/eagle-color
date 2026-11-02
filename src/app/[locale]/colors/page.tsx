import type { Metadata } from "next";
import { ColorExplorer } from "@/components/ColorExplorer";
import { getMessages } from "@/i18n/messages";
import { resolveLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return { title: getMessages(locale).colors.title };
}

export default async function ColorsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const messages = getMessages(locale);

  return (
    <div className="w-full">
      <h1 className="sr-only">{messages.colors.title}</h1>
      <ColorExplorer locale={locale} messages={messages} />
    </div>
  );
}
