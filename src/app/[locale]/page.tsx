import Link from "next/link";
import type { Metadata } from "next";
import { Hero } from "@/components/Hero";
import { HomeMarquee } from "@/components/HomeMarquee";
import { HomeColorStories } from "@/components/HomeColorStories";
import { HomeTryColoring } from "@/components/HomeTryColoring";
import { ProductFamilyCarousel } from "@/components/ProductFamilyCarousel";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { company } from "@/data/company";
import { getMessages } from "@/i18n/messages";
import { resolveLocale } from "@/lib/locale";
import { localePath } from "@/lib/paths";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const messages = getMessages(locale);
  return {
    title: messages.meta.title,
    description: messages.meta.description,
  };
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const messages = getMessages(locale);
  const taglines = company.homepageTaglines[locale];

  return (
    <div>
      <Hero locale={locale} messages={messages} taglines={taglines} />
      <HomeMarquee locale={locale} />

      <div data-scroll-theme="theme-white" data-scroll-theme-when="visible">
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-24">
          <HomeColorStories
            locale={locale}
            messages={messages}
            section="featured"
          />
        </section>

        <section>
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-24">
            <ProductFamilyCarousel locale={locale} messages={messages} />
          </div>
        </section>

        <section id="inspired">
          <div className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6 md:py-24">
            <HomeTryColoring locale={locale} messages={messages} />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-24">
          <HomeColorStories
            locale={locale}
            messages={messages}
            section="favorites"
          />
        </section>

        <section>
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-20 sm:px-6 md:py-24 lg:grid-cols-2">
            <div>
              <SectionHeading
                title={messages.home.contactTitle}
                subtitle={messages.contact.subtitle}
                action={
                  <Link
                    href={localePath(locale, "/contact")}
                    className="inline-flex h-11 items-center rounded-full bg-lime px-5 text-sm font-medium text-white transition hover:brightness-110"
                  >
                    {messages.home.contactCta}
                  </Link>
                }
              />
            </div>
            <Reveal delay={0.1}>
              <div className="rounded-3xl border border-line bg-background p-8">
                <h3 className="text-2xl font-semibold">
                  {messages.home.contactTitle}
                </h3>
                <p className="mt-3 text-sm text-muted">{company.contact.address}</p>
                <p className="mt-1 text-sm text-foreground">{company.contact.phone}</p>
                <Link
                  href={localePath(locale, "/contact")}
                  className="mt-6 inline-flex h-11 items-center rounded-full bg-lime px-5 text-sm font-medium text-white"
                >
                  {messages.home.contactCta}
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </div>
    </div>
  );
}
