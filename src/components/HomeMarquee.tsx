"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";
import { company } from "@/data/company";
import type { Locale } from "@/i18n/config";
import { applyTheme, isThemeNodeActive } from "@/components/ScrollThemeController";
import { usePinnedSectionProgress } from "@/lib/usePinnedSectionProgress";

const WORD_FROM = 0.04;
const WORD_TO = 0.78;

const visuals = [
  {
    id: "presentation",
    theme: "theme-orange",
    tone: "#f49921",
  },
  {
    id: "ceo",
    theme: "theme-green",
    tone: "#5d973f",
  },
  {
    id: "quality",
    theme: "theme-blue",
    tone: "#236bc1",
  },
] as const;

function themeForProgress(progress: number) {
  const total = visuals.length;
  for (let index = total - 1; index >= 1; index -= 1) {
    if (progress >= (index - 1 + WORD_TO) / total) {
      return visuals[index].theme;
    }
  }
  if (progress >= WORD_FROM / total) return visuals[0].theme;
  return "theme-white";
}

function slidesFor(locale: Locale) {
  return visuals.map((visual) => {
    const section = company.about.find((item) => item.id === visual.id);
    return {
      ...visual,
      body: section?.summary[locale] ?? "",
    };
  });
}

function splitWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean);
}

function Word({
  progress,
  appear,
  fadeOut,
  children,
}: {
  progress: MotionValue<number>;
  appear: readonly [number, number];
  fadeOut: readonly [number, number] | null;
  children: string;
}) {
  const start = appear[0];
  const shown = Math.max(appear[1], start + 0.008);
  const keys = fadeOut
    ? [start, shown, fadeOut[0], fadeOut[1]]
    : [start, shown, 0.999, 1];
  const opacity = useTransform(
    progress,
    keys,
    fadeOut ? [0, 1, 1, 0] : [0, 1, 1, 1],
  );
  const y = useTransform(
    progress,
    keys,
    fadeOut ? [16, 0, 0, -12] : [16, 0, 0, 0],
  );

  return (
    <motion.span
      style={{ opacity, y }}
      className="mr-[0.28em] inline-block last:mr-0 will-change-transform"
    >
      {children}
    </motion.span>
  );
}

function ScrollWords({
  text,
  progress,
  from,
  to,
  fadeOut,
}: {
  text: string;
  progress: MotionValue<number>;
  from: number;
  to: number;
  fadeOut: readonly [number, number] | null;
}) {
  const words = splitWords(text);
  const count = words.length;

  return (
    <>
      {words.map((word, index) => {
        const appearStart = from + ((to - from) * index) / count;
        const appearEnd = from + ((to - from) * (index + 1)) / count;
        return (
          <Word
            key={`${word}-${index}`}
            progress={progress}
            appear={[appearStart, appearEnd]}
            fadeOut={fadeOut}
          >
            {word}
          </Word>
        );
      })}
    </>
  );
}

function ProgressTick({
  index,
  total,
  progress,
}: {
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const scaleX = useTransform(
    progress,
    [index / total, (index + 0.85) / total],
    [0, 1],
  );

  return (
    <span className="h-1 w-8 overflow-hidden rounded-full bg-foreground/20">
      <motion.span className="block h-full origin-left bg-foreground" style={{ scaleX }} />
    </span>
  );
}

function Slide({
  slide,
  index,
  total,
  progress,
}: {
  slide: ReturnType<typeof slidesFor>[number];
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const span = 1 / total;
  const start = index * span;
  const end = (index + 1) * span;
  const last = index === total - 1;
  const fadeOut = last
    ? null
    : ([end - span * 0.16, Math.min(1, end + span * 0.02)] as const);

  return (
    <li className="pointer-events-none absolute inset-0 flex items-center justify-center px-8 sm:px-14">
      <p className="max-w-4xl text-center text-3xl leading-tight font-semibold tracking-tight text-foreground sm:text-5xl sm:leading-[1.15] lg:text-6xl">
        <ScrollWords
          text={slide.body}
          progress={progress}
          from={start + span * WORD_FROM}
          to={start + span * WORD_TO}
          fadeOut={fadeOut}
        />
      </p>
    </li>
  );
}

function applyMarqueeTheme(next: string) {
  const handover = document.querySelector<HTMLElement>(
    '[data-scroll-theme-when="visible"]',
  );
  if (handover && isThemeNodeActive(handover, window.innerHeight * 0.06)) {
    applyTheme(
      handover.getAttribute("data-scroll-theme") || "theme-white",
    );
    return;
  }
  applyTheme(next);
}

export function HomeMarquee({ locale }: { locale: Locale }) {
  const slides = slidesFor(locale);
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState("theme-orange");
  const scrollYProgress = usePinnedSectionProgress(sectionRef);

  useMotionValueEvent(scrollYProgress, "change", (value) => {
    const next = themeForProgress(value);
    setTheme((current) => (current === next ? current : next));
    applyMarqueeTheme(next);
  });

  useEffect(() => {
    const next = themeForProgress(scrollYProgress.get());
    setTheme(next);
    applyMarqueeTheme(next);
  }, [scrollYProgress]);

  if (reduce) {
    return (
      <section aria-label="Eagle Color en quelques mots" className="bg-background">
        <div className="grid md:grid-cols-3">
          {slides.map((slide) => {
            const dark = slide.theme === "theme-orange";
            return (
              <article
                key={slide.id}
                className="px-6 py-16 sm:px-10"
                style={{ backgroundColor: slide.tone }}
              >
                <p
                  className={`text-3xl leading-tight font-semibold tracking-tight ${dark ? "text-foreground" : "text-white"}`}
                >
                  {slide.body}
                </p>
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      aria-label="Eagle Color en quelques mots"
      className="relative h-[220dvh] bg-background"
    >
      <div className="sticky top-0 h-dvh overflow-hidden bg-background">
        <div
          className="pointer-events-none absolute top-0 left-0 h-px w-full"
          data-scroll-theme={theme}
          aria-hidden
        />
        <ul className="relative h-full">
          {slides.map((slide, index) => (
            <Slide
              key={slide.id}
              slide={slide}
              index={index}
              total={slides.length}
              progress={scrollYProgress}
            />
          ))}
        </ul>
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center gap-2">
          {slides.map((item, index) => (
            <ProgressTick
              key={item.id}
              index={index}
              total={slides.length}
              progress={scrollYProgress}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
