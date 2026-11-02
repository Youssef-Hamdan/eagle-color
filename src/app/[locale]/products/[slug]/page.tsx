import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getProduct,
  productDescription,
  products,
} from "@/data/products";
import { SectionHeading } from "@/components/SectionHeading";
import { locales } from "@/i18n/config";
import { getMessages } from "@/i18n/messages";
import { resolveLocale } from "@/lib/locale";
import { localePath } from "@/lib/paths";

export function generateStaticParams() {
  return products.flatMap((product) =>
    locales.map((locale) => ({
      locale,
      slug: product.slug,
    })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  return { title: product?.name ?? "Eagle Color" };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;
  const locale = await resolveLocale(params);
  const product = getProduct(slug);
  const messages = getMessages(locale);
  if (!product) notFound();

  const related = products.filter(
    (item) => item.familyKey === product.familyKey && item.slug !== product.slug,
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
      <Link
        href={localePath(locale, "/products")}
        className="text-sm text-cyan hover:underline"
      >
        ← {messages.products.back}
      </Link>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_1.1fr]">
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-[10px] bg-surface-2">
          <Image
            src={product.image}
            alt={product.name}
            width={900}
            height={900}
            className="h-full w-full object-contain p-8"
            sizes="(max-width: 1024px) 100vw, 50vw"
            priority
          />
        </div>
        <div>
          <SectionHeading
            as="h1"
            kicker={product.category}
            title={product.name}
            subtitle={productDescription(product, locale)}
            kickerClassName="text-cyan"
            action={
              product.datasheetUrl ? (
                <a
                  href={product.datasheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center rounded-full bg-cyan px-5 text-sm font-medium text-white"
                >
                  {messages.products.datasheet}
                </a>
              ) : null
            }
          />
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-16">
          <h2 className="text-xl font-semibold">{messages.products.related}</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {related.map((item) => (
              <Link
                key={item.slug}
                href={localePath(locale, `/products/${item.slug}`)}
                className="rounded-full border border-line px-4 py-2 text-sm text-muted hover:border-cyan hover:text-foreground"
              >
                {item.name}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
