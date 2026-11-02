"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import { productFamilies, products } from "@/data/products";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { localePath } from "@/lib/paths";
import { SectionHeading } from "@/components/SectionHeading";

const ACCENTS = ["var(--orange)", "var(--lime)", "var(--cyan)", "var(--purple)"] as const;
const SPEED_PX_PER_SEC = 38;

type Family = (typeof productFamilies)[number];

function familyLead(family: Family) {
  return products.find((product) => product.familyKey === family.key);
}

export function ProductFamilyCarousel({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const inViewRef = useRef(true);

  const cardAmount = () => {
    const node = scrollerRef.current;
    const card = node?.querySelector<HTMLElement>("[data-family-card]");
    return card ? card.offsetWidth + 20 : 380;
  };

  const wrapLoop = (node: HTMLDivElement) => {
    const loopAt = node.scrollWidth / 2;
    if (loopAt <= 0) return;
    if (node.scrollLeft >= loopAt) node.scrollLeft -= loopAt;
    if (node.scrollLeft < 0) node.scrollLeft += loopAt;
  };

  const scrollBy = useCallback((direction: number) => {
    const node = scrollerRef.current;
    if (!node) return;
    pausedRef.current = true;
    node.scrollBy({ left: direction * cardAmount(), behavior: "smooth" });
    window.setTimeout(() => {
      pausedRef.current = false;
    }, 650);
  }, []);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
      },
      { threshold: 0.2 },
    );
    io.observe(node);

    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.064);
      last = now;
      if (!pausedRef.current && !document.hidden && inViewRef.current) {
        node.scrollLeft += SPEED_PX_PER_SEC * dt;
        wrapLoop(node);
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, []);

  const pause = () => {
    pausedRef.current = true;
  };
  const resume = () => {
    pausedRef.current = false;
  };

  const slides = [0, 1].flatMap((copy) =>
    productFamilies.map((family) => ({ family, copy })),
  );

  return (
    <div>
      <SectionHeading
        title={messages.home.familiesSubtitle}
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollBy(-1)}
              className="h-11 w-11 rounded-full border border-line text-lg text-foreground transition hover:border-cyan"
              aria-label={messages.favorites.prev}
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => scrollBy(1)}
              className="h-11 w-11 rounded-full border border-line text-lg text-foreground transition hover:border-cyan"
              aria-label={messages.favorites.next}
            >
              ›
            </button>
            <Link
              href={localePath(locale, "/products")}
              className="inline-flex h-11 items-center rounded-full bg-orange px-5 text-sm font-medium text-white transition hover:brightness-110"
            >
              {messages.hero.ctaProducts}
            </Link>
          </div>
        }
      />

      <div
        className="mt-12"
        onMouseEnter={pause}
        onMouseLeave={resume}
      >
        <div
          ref={scrollerRef}
          tabIndex={0}
          onFocus={pause}
          onBlur={resume}
          onPointerDown={pause}
          onPointerUp={resume}
          className="scrollbar-hide flex gap-5 overflow-x-auto pb-2"
        >
          {slides.map(({ family, copy }, index) => {
            const sample = familyLead(family);
            const title = sample?.name ?? family.categories[0];
            const href = localePath(
              locale,
              sample ? `/products/${sample.slug}` : "/products",
            );
            const accent = ACCENTS[index % ACCENTS.length];

            return (
              <Link
                key={`${family.key}-${copy}`}
                data-family-card
                href={href}
                className="group relative w-[min(78vw,22rem)] shrink-0 overflow-hidden rounded-[1.5rem] ring-1 ring-black/5"
              >
                <div
                  className="relative aspect-[4/5] overflow-hidden"
                  style={{
                    background: `color-mix(in srgb, ${accent} 14%, var(--background))`,
                  }}
                >
                  <Image
                    src={family.image}
                    alt={title}
                    width={720}
                    height={900}
                    className="h-full w-full object-contain p-8 transition duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 sm:p-10"
                    sizes="352px"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent px-5 pt-24 pb-5">
                    <p className="text-[11px] tracking-[0.18em] text-white/80 uppercase">
                      {family.categories[0]}
                    </p>
                    <h3 className="mt-1 text-xl font-semibold text-balance text-white">
                      {title}
                    </h3>
                    <p className="mt-3 text-sm font-medium text-white/90">
                      {messages.products.details}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
