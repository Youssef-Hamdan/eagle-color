"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  productCategories,
  products,
  type Product,
} from "@/data/products";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { localePath } from "@/lib/paths";

function ProductCard({
  product,
  locale,
  detailsLabel,
}: {
  product: Product;
  locale: Locale;
  detailsLabel: string;
}) {
  return (
    <Link
      href={localePath(locale, `/products/${product.slug}`)}
      className="group overflow-hidden rounded-2xl transition"
    >
      <div className="flex aspect-[4/3] items-center justify-center rounded-[10px] bg-surface-2">
        <Image
          src={product.image}
          alt={product.name}
          width={640}
          height={480}
          className="h-full w-full object-contain p-4 transition duration-500 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, 33vw"
        />
      </div>
      <div className="p-4">
        <p className="text-xs tracking-wide text-cyan uppercase">
          {product.category}
        </p>
        <h3 className="mt-1 text-base font-medium text-foreground">
          {product.name}
        </h3>
        <p className="mt-3 text-sm text-muted">{detailsLabel}</p>
      </div>
    </Link>
  );
}

export function ProductCatalog({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  const [category, setCategory] = useState("all");
  const filtered = useMemo(
    () =>
      category === "all"
        ? products
        : products.filter((product) => product.category === category),
    [category],
  );

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`rounded-full px-3 py-1.5 text-sm transition ${
            category === "all"
              ? "bg-cyan text-white"
              : "border border-line bg-surface text-muted hover:text-foreground"
          }`}
        >
          {messages.products.all}
        </button>
        {productCategories.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            className={`rounded-full px-3 py-1.5 text-sm transition ${
              category === item
                ? "bg-cyan text-white"
                : "border border-line bg-surface text-muted hover:text-foreground"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => (
          <ProductCard
            key={product.slug}
            product={product}
            locale={locale}
            detailsLabel={messages.products.details}
          />
        ))}
      </div>
    </div>
  );
}
