"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { colorName, getPaintColor } from "@/data/colors";
import { inspiredScenes, sceneName } from "@/data/rooms";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { useFavorites } from "@/lib/favorites";
import { localePath } from "@/lib/paths";
import { SectionHeading } from "@/components/SectionHeading";

const SLIDE_MS = 4500;

export function HomeTryColoring({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  const { ids } = useFavorites();
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % inspiredScenes.length);
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  const chosen = useMemo(
    () => ids.map((id) => getPaintColor(id)).filter((item) => item != null),
    [ids],
  );

  const moreHref = localePath(locale, "/visualizer");
  const paletteHref = localePath(locale, "/colors");
  const colorQuery = chosen[0] ? `&color=${chosen[0].id}` : "";

  return (
    <div>
      <SectionHeading
        title={messages.home.tryColoringTitle}
        subtitle={messages.home.tryColoringBody}
      />

      <div className="mt-8 flex items-center gap-4 sm:gap-5">
        <div
          className="relative h-[42vh] max-h-[380px] min-h-[220px] min-w-0 flex-1 overflow-hidden rounded-2xl border border-line bg-surface-2 md:h-[62vh] md:max-h-[680px] md:min-h-[280px]"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div
            className="flex h-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(-${index * 100}%)` }}
          >
            {inspiredScenes.map((scene) => {
              const title = sceneName(scene, locale);
              return (
                <Link
                  key={scene.id}
                  href={localePath(
                    locale,
                    `/visualizer?image=${scene.id}${colorQuery}`,
                  )}
                  className="relative h-full w-full min-w-full shrink-0"
                >
                  <Image
                    src={scene.src}
                    alt={title}
                    fill
                    priority={scene.id === inspiredScenes[0].id}
                    className="object-cover"
                    sizes="(max-width: 1024px) 100vw, 70vw"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-5 py-5 sm:px-7 sm:py-7">
                    <p className="text-lg font-semibold text-white sm:text-xl">
                      {title}
                    </p>
                    <p className="mt-1 text-sm text-white/80">
                      {messages.home.tryColoringCta}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        <Link
          href={moreHref}
          className="shrink-0 whitespace-nowrap text-xs font-semibold tracking-[0.22em] text-foreground uppercase transition hover:text-cyan"
          aria-label={messages.home.showMore}
          title={messages.home.showMore}
        >
          {messages.home.showMore}
        </Link>
      </div>

      <div className="mt-5">
        {!ready ? (
          <div className="h-16 rounded-md bg-surface" />
        ) : chosen.length === 0 ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">{messages.home.selectFromPalette}</p>
            <Link
              href={paletteHref}
              className="inline-flex h-10 items-center justify-center rounded-full bg-orange px-4 text-sm font-medium text-white transition hover:brightness-110"
            >
              {messages.home.selectFromPaletteCta}
            </Link>
          </div>
        ) : (
          <div>
            <p className="mb-3 text-sm font-medium text-foreground">
              {messages.home.yourColors}
            </p>
            <div className="flex items-center gap-3">
              <div className="scrollbar-hide flex min-w-0 flex-1 gap-3 overflow-x-auto">
                {chosen.map((item) => (
                  <Link
                    key={item.id}
                    href={localePath(
                      locale,
                      `/visualizer?image=${inspiredScenes[index]?.id ?? inspiredScenes[0].id}&color=${item.id}`,
                    )}
                    title={`${colorName(item, locale)} · ${item.id}`}
                    className="h-16 w-16 shrink-0 transition hover:-translate-y-0.5"
                    style={{ borderRadius: 10, backgroundColor: item.hex }}
                  />
                ))}
              </div>
              <Link
                href={paletteHref}
                className="inline-flex h-16 shrink-0 items-center gap-2 border-2 border-dashed border-cyan bg-cyan/10 px-4 text-sm font-semibold text-cyan transition hover:bg-cyan hover:text-white"
                style={{ borderRadius: 10 }}
              >
                <span className="text-xl leading-none">+</span>
                {messages.visualizer.addColor}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
