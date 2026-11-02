"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion, useTransform } from "motion/react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { localePath } from "@/lib/paths";
import { usePinnedSectionProgress } from "@/lib/usePinnedSectionProgress";

const FALLBACK_DURATION = 3.25;
const expo = [0.16, 1, 0.3, 1] as const;

const copyContainer = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.18, delayChildren: 0.12 },
  },
};

const lineGroup = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.2 },
  },
};

const lineReveal = {
  hidden: { y: "100%" },
  show: {
    y: "0%",
    transition: { duration: 0.9, ease: expo },
  },
};

const fadeIn = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: expo },
  },
};

const ctaGroup = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.1 },
  },
};

function splitHeadline(text: string) {
  const separator = " pour ";
  const index = text.toLowerCase().indexOf(separator);
  if (index <= 0) return [text];
  return [text.slice(0, index), text.slice(index).trim()];
}

function ClipLine({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.span
      className={`block overflow-hidden ${className ?? ""}`}
      variants={{ hidden: {}, show: {} }}
    >
      <motion.span className="block will-change-transform" variants={lineReveal}>
        {children}
      </motion.span>
    </motion.span>
  );
}

function mapVideoTime(progress: number, duration: number) {
  const input = [0, 0.12, 0.88, 1];
  const output = [0, 0.2, Math.max(duration - 0.2, 0), duration];
  if (progress <= input[0]) return output[0];
  for (let i = 1; i < input.length; i++) {
    if (progress <= input[i]) {
      const span = input[i] - input[i - 1];
      const t = span === 0 ? 1 : (progress - input[i - 1]) / span;
      return output[i - 1] + (output[i] - output[i - 1]) * t;
    }
  }
  return output[output.length - 1];
}

export function Hero({
  locale,
  messages,
  taglines,
}: {
  locale: Locale;
  messages: Messages;
  taglines: readonly string[];
}) {
  const reduce = useReducedMotion();
  const containerRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playIntro, setPlayIntro] = useState(false);
  const scrollYProgress = usePinnedSectionProgress(containerRef);
  const overlayOpacity = useTransform(scrollYProgress, [0.68, 0.78], [1, 0]);
  const overlayY = useTransform(scrollYProgress, [0.68, 0.78], [0, 20]);
  const headline = splitHeadline(taglines[0]);

  useEffect(() => {
    if (reduce) return;
    const frame = requestAnimationFrame(() => setPlayIntro(true));
    return () => cancelAnimationFrame(frame);
  }, [reduce]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    let seeking = false;
    let pending: number | null = null;
    let seekTimer = 0;

    video.autoplay = false;
    video.muted = true;
    video.playsInline = true;
    video.pause();

    const lengthOf = () =>
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : FALLBACK_DURATION;

    const targetTime = () =>
      reduce
        ? lengthOf()
        : mapVideoTime(scrollYProgress.get(), lengthOf());

    const applyTime = (time: number) => {
      if (cancelled || video.readyState < 1) return;
      video.pause();
      const next = Math.min(Math.max(time, 0), Math.max(lengthOf() - 0.04, 0));
      if (Math.abs(video.currentTime - next) < 0.04) return;
      if (seeking) {
        pending = next;
        return;
      }
      seeking = true;
      window.clearTimeout(seekTimer);
      try {
        video.currentTime = next;
      } catch {
        seeking = false;
        return;
      }
      if (!video.seeking) {
        seeking = false;
        return;
      }
      seekTimer = window.setTimeout(() => {
        seeking = false;
      }, 80);
    };

    const onSeeked = () => {
      window.clearTimeout(seekTimer);
      seeking = false;
      video.pause();
      if (pending === null) return;
      const next = pending;
      pending = null;
      applyTime(next);
    };

    const stopPlayback = () => {
      video.pause();
    };

    const onReady = () => {
      applyTime(targetTime());
    };

    video.addEventListener("play", stopPlayback);
    video.addEventListener("seeked", onSeeked);
    if (video.readyState >= 1) onReady();
    else video.addEventListener("loadeddata", onReady, { once: true });

    const unsubscribe = scrollYProgress.on("change", () => {
      applyTime(targetTime());
    });

    return () => {
      cancelled = true;
      unsubscribe();
      window.clearTimeout(seekTimer);
      video.pause();
      video.removeEventListener("play", stopPlayback);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("loadeddata", onReady);
    };
  }, [reduce, scrollYProgress]);

  return (
    <section
      ref={containerRef}
      data-hero
      data-scroll-theme="theme-white"
      className={`relative bg-background ${reduce ? "h-dvh" : "h-[240dvh]"}`}
    >
      <div className="sticky top-0 h-dvh overflow-hidden bg-background">
          <div className="absolute inset-[var(--hero-inset)] z-0 overflow-hidden rounded-[1.25rem] sm:rounded-[1.5rem]">
            <video
              ref={videoRef}
              className="h-full w-full object-cover object-center"
              src="/videos/eagle-color.mp4"
              poster="/images/landing/hero-poster.png"
              muted
              playsInline
              preload="auto"
              autoPlay={false}
              loop={false}
              disablePictureInPicture
              aria-label={messages.hero.videoAria}
            />
          </div>

        <motion.div
          className="pointer-events-none absolute inset-[var(--hero-inset)] z-10 flex flex-col justify-end px-6 pb-8 sm:px-10 sm:pb-10 lg:px-12 lg:pb-12"
          style={
            reduce
              ? undefined
              : { opacity: overlayOpacity, y: overlayY }
          }
        >
          <motion.div
            variants={copyContainer}
            initial={reduce ? false : "hidden"}
            animate={reduce || playIntro ? "show" : "hidden"}
            className="pointer-events-auto flex w-full flex-col justify-between gap-8 sm:flex-row sm:items-end"
          >
            <div className="max-w-3xl text-white">
              <motion.h1
                variants={lineGroup}
                className="max-w-3xl text-4xl font-medium leading-[1.1] tracking-tight drop-shadow-[0_2px_16px_rgba(0,0,0,0.35)] sm:text-6xl lg:text-[4.75rem] lg:leading-[1.05]"
              >
                {headline.map((line) => (
                  <ClipLine key={line} className="pb-[0.04em]">
                    {line}
                  </ClipLine>
                ))}
              </motion.h1>
              <ClipLine className="mt-5 max-w-lg text-lg leading-8 text-white/90 sm:text-xl">
                {taglines[1]}
              </ClipLine>
            </div>

            <motion.div
              variants={ctaGroup}
              className="w-full max-w-[22rem] shrink-0 space-y-3"
            >
              <motion.div
                variants={fadeIn}
                whileHover={reduce ? undefined : { y: -4, scale: 1.02 }}
                whileTap={reduce ? undefined : { scale: 0.98 }}
                transition={{ type: "spring", stiffness: 420, damping: 24 }}
              >
                <Link
                  href={localePath(locale, "/colors")}
                  className="group flex items-center justify-between gap-4 rounded-2xl bg-white px-4 py-3.5 shadow-[0_12px_40px_rgba(0,0,0,0.18)] ring-1 ring-black/5 transition-shadow hover:shadow-[0_18px_48px_rgba(0,0,0,0.22)]"
                >
                  <span>
                    <span className="block text-[15px] font-medium text-foreground">
                      {messages.hero.ctaPalette}
                    </span>
                    <span className="mt-1 flex items-center gap-1.5">
                      {["#f49921", "#5d973f", "#236bc1", "#8f15b7"].map(
                        (swatch) => (
                          <span
                            key={swatch}
                            className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
                            style={{ backgroundColor: swatch }}
                          />
                        ),
                      )}
                    </span>
                  </span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-white transition group-hover:bg-orange">
                    <svg
                      viewBox="0 0 16 16"
                      className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
                      fill="none"
                      aria-hidden
                    >
                      <path
                        d="M3 8h10M9 4l4 4-4 4"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </Link>
              </motion.div>
              <motion.div
                variants={fadeIn}
                whileHover={reduce ? undefined : { y: -4, scale: 1.02 }}
                whileTap={reduce ? undefined : { scale: 0.98 }}
                transition={{ type: "spring", stiffness: 420, damping: 24 }}
              >
                <Link
                  href={localePath(locale, "/visualizer")}
                  className="group relative flex h-14 w-full items-center justify-center overflow-hidden rounded-2xl bg-orange text-sm font-medium text-white shadow-[0_12px_32px_rgba(244,153,33,0.4)]"
                >
                  <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
                  <span className="relative flex items-center gap-2">
                    {messages.hero.ctaVisualizer}
                    <svg
                      viewBox="0 0 16 16"
                      className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
                      fill="none"
                      aria-hidden
                    >
                      <path
                        d="M3 8h10M9 4l4 4-4 4"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
