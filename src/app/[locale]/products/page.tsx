import type { Metadata } from "next";
import { ProductCatalog } from "@/components/ProductCatalog";
import { SectionHeading } from "@/components/SectionHeading";
import { getMessages } from "@/i18n/messages";
import { resolveLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return { title: getMessages(locale).products.title };
}

export default async function ProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const messages = getMessages(locale);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <SectionHeading
        as="h1"
        title={messages.products.title}
        subtitle={messages.products.subtitle}
        kickerClassName="text-purple"
      />
      <div className="mt-10">
        <ProductCatalog locale={locale} messages={messages} />
      </div>
    </div>
  );
}
