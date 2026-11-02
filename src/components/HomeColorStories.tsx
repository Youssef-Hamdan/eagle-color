"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  colorName,
  getPaintColor,
  hexToHsl,
  paintColors,
  type PaintColor,
} from "@/data/colors";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { useFavorites } from "@/lib/favorites";
import { localePath } from "@/lib/paths";
import { FavoriteButton } from "@/components/FavoriteButton";
import { SectionHeading } from "@/components/SectionHeading";

const FEATURED_COUNT = 7;

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickMomentColors(count: number): PaintColor[] {
  const day = Number(new Date().toISOString().slice(0, 10).replaceAll("-", ""));
  const rand = mulberry32(day);
  const pool = [...paintColors];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const current = pool[i];
    pool[i] = pool[j];
    pool[j] = current;
  }
  return pool.slice(0, count);
}

function isLightHex(hex: string) {
  return hexToHsl(hex).l > 0.78;
}

function ColorCard({
  id,
  locale,
  messages,
  favorited,
  full,
  onToggle,
}: {
  id: string;
  locale: Locale;
  messages: Messages;
  favorited: boolean;
  full: boolean;
  onToggle: () => void;
}) {
  const color = getPaintColor(id);
  if (!color) return null;

  return (
    <article className="relative w-full min-w-44 overflow-hidden rounded-2xl border border-line bg-background shadow-sm">
      <Link href={localePath(locale, "/colors")} className="block">
        <span
          className="block h-36 w-full"
          style={{ backgroundColor: color.hex }}
        />
        <span className="block px-3 py-2">
          <span className="block text-sm font-medium text-foreground">
            {colorName(color, locale)}
          </span>
          <span className="block text-xs text-muted">{color.id}</span>
        </span>
      </Link>
      <div className="absolute top-2 right-2">
        <FavoriteButton
          active={favorited}
          disabled={!favorited && full}
          labelAdd={messages.favorites.add}
          labelRemove={messages.favorites.remove}
          onToggle={onToggle}
        />
      </div>
    </article>
  );
}

function FeaturedChip({
  id,
  locale,
  messages,
  favorited,
  full,
  onToggle,
  featured = false,
  index,
}: {
  id: string;
  locale: Locale;
  messages: Messages;
  favorited: boolean;
  full: boolean;
  onToggle: () => void;
  featured?: boolean;
  index: number;
}) {
  const color = getPaintColor(id);
  const reduce = useReducedMotion();
  if (!color) return null;

  const light = isLightHex(color.hex);
  const name = colorName(color, locale);

  return (
    <motion.article
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{
        duration: 0.55,
        delay: reduce ? 0 : index * 0.05,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={reduce ? undefined : { y: featured ? -6 : -10 }}
      className={`group relative flex h-full min-h-0 flex-col overflow-hidden rounded-[1.35rem] bg-background shadow-[0_10px_30px_rgba(40,40,40,0.08)] ring-1 ${
        light ? "ring-black/10" : "ring-black/5"
      } ${
        featured
          ? "min-h-[280px] sm:min-h-[340px] lg:min-h-[28rem]"
          : "min-h-[200px]"
      }`}
    >
      <Link
        href={localePath(locale, "/colors")}
        className="flex min-h-0 flex-1 flex-col"
        aria-label={`${name} · ${color.id}`}
      >
        <span
          className="relative min-h-0 flex-1 overflow-hidden"
          style={{ backgroundColor: color.hex }}
        >
          <span
            aria-hidden
            className="absolute top-3 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-background shadow-[inset_0_1px_2px_rgba(40,40,40,0.28)]"
          />
          {featured ? (
            <span
              className={`absolute inset-x-0 bottom-0 bg-gradient-to-t px-5 pt-16 pb-5 ${
                light ? "from-black/25 to-transparent" : "from-black/45 to-transparent"
              }`}
            >
              <span
                className={`block text-2xl font-semibold tracking-tight sm:text-3xl ${
                  light ? "text-foreground" : "text-white"
                }`}
              >
                {name}
              </span>
              <span
                className={`mt-1 block text-xs tracking-[0.16em] uppercase ${
                  light ? "text-foreground/70" : "text-white/75"
                }`}
              >
                {color.id}
              </span>
            </span>
          ) : null}
        </span>
        {featured ? null : (
          <span className="block px-3.5 py-3">
            <span className="block truncate text-sm font-semibold text-foreground">
              {name}
            </span>
            <span className="mt-0.5 block text-[11px] tracking-[0.14em] text-muted uppercase">
              {color.id}
            </span>
          </span>
        )}
      </Link>
      <div className="absolute top-2 right-2">
        <FavoriteButton
          active={favorited}
          disabled={!favorited && full}
          labelAdd={messages.favorites.add}
          labelRemove={messages.favorites.remove}
          onToggle={onToggle}
        />
      </div>
    </motion.article>
  );
}

export function HomeColorStories({
  locale,
  messages,
  section = "all",
}: {
  locale: Locale;
  messages: Messages;
  section?: "featured" | "favorites" | "all";
}) {
  const { ids, has, toggle, full } = useFavorites();
  const featured = useMemo(() => pickMomentColors(FEATURED_COUNT), []);

  const favorites = useMemo(
    () => ids.map((id) => getPaintColor(id)).filter(Boolean),
    [ids],
  );

  const showFeatured = section === "all" || section === "featured";
  const showFavorites = section === "all" || section === "favorites";
  const lead = featured[0];
  const rest = featured.slice(1);

  return (
    <div className="space-y-14">
      {showFeatured ? (
        <section>
          <SectionHeading
            title={messages.favorites.featuredTitle}
            subtitle={messages.favorites.featuredSubtitle}
            action={
              <Link
                href={localePath(locale, "/colors")}
                className="inline-flex h-11 items-center rounded-full bg-orange px-5 text-sm font-medium text-white transition hover:brightness-110"
              >
                {messages.hero.ctaPalette}
              </Link>
            }
          />

          {lead ? (
            <div className="mt-10 grid items-stretch gap-3 lg:grid-cols-12 lg:gap-4">
              <div className="lg:col-span-5">
                <FeaturedChip
                  id={lead.id}
                  locale={locale}
                  messages={messages}
                  favorited={has(lead.id)}
                  full={full}
                  featured
                  index={0}
                  onToggle={() => toggle(lead.id)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-7">
                {rest.map((color, index) => (
                  <FeaturedChip
                    key={color.id}
                    id={color.id}
                    locale={locale}
                    messages={messages}
                    favorited={has(color.id)}
                    full={full}
                    index={index + 1}
                    onToggle={() => toggle(color.id)}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {showFavorites ? (
        <section>
          <SectionHeading
            kicker={messages.favorites.kicker}
            title={messages.favorites.title}
            kickerClassName="text-cyan"
          />

          {favorites.length === 0 ? (
            <p className="mt-5 text-sm text-muted">{messages.favorites.empty}</p>
          ) : (
            <div className="marquee mt-6 overflow-hidden pb-2">
              <div className="marquee-track flex w-max gap-4">
                {[0, 1].flatMap((copy) =>
                  favorites.map((color) =>
                    color ? (
                      <div
                        key={`${copy}-${color.id}`}
                        className="w-44 shrink-0"
                      >
                        <ColorCard
                          id={color.id}
                          locale={locale}
                          messages={messages}
                          favorited
                          full={full}
                          onToggle={() => toggle(color.id)}
                        />
                      </div>
                    ) : null,
                  ),
                )}
              </div>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
