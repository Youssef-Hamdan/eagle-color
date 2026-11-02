"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

const ease = [0.22, 1, 0.36, 1] as const;

function splitWords(text: string) {
  return text.trim().split(/\s+/).filter(Boolean);
}

function accentBar(kickerClassName: string) {
  if (kickerClassName.includes("purple")) return "bg-purple";
  if (kickerClassName.includes("cyan")) return "bg-cyan";
  if (kickerClassName.includes("lime")) return "bg-lime";
  return "bg-orange";
}

export function SectionHeading({
  kicker,
  title,
  subtitle,
  action,
  kickerClassName = "text-orange",
  className = "",
  as = "h2",
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  kickerClassName?: string;
  className?: string;
  as?: "h1" | "h2";
}) {
  const reduce = useReducedMotion();
  const words = splitWords(title);
  const TitleTag = as;

  return (
    <motion.header
      className={`flex flex-wrap items-end justify-between gap-6 ${className}`}
      initial={reduce ? false : "hidden"}
      whileInView="show"
      viewport={{ once: true, margin: "-80px" }}
    >
      <div className="min-w-0 max-w-4xl">
        {kicker ? (
          <motion.p
            variants={{
              hidden: { opacity: 0, y: 10 },
              show: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.55, ease },
              },
            }}
            className={`text-xs font-medium tracking-[0.22em] uppercase sm:text-sm ${kickerClassName}`}
          >
            {kicker}
          </motion.p>
        ) : null}

        <TitleTag className={`${kicker ? "mt-3" : ""} flex flex-wrap text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl lg:leading-[1.05]`}>
          {words.map((word, index) => (
            <span key={`${word}-${index}`} className="overflow-hidden pb-[0.08em]">
              <motion.span
                className="mr-[0.28em] inline-block last:mr-0 will-change-transform"
                variants={{
                  hidden: reduce ? { y: "0%" } : { y: "110%" },
                  show: {
                    y: "0%",
                    transition: {
                      duration: 0.9,
                      ease,
                      delay: reduce ? 0 : 0.1 + Math.min(index, 10) * 0.045,
                    },
                  },
                }}
              >
                {word}
              </motion.span>
            </span>
          ))}
        </TitleTag>

        {kicker ? (
          <motion.span
            aria-hidden
            variants={{
              hidden: { scaleX: 0, opacity: 0 },
              show: {
                scaleX: 1,
                opacity: 1,
                transition: { duration: 0.75, ease, delay: 0.28 },
              },
            }}
            className={`mt-5 block h-px w-16 origin-left ${accentBar(kickerClassName)}`}
          />
        ) : null}

        {subtitle ? (
          <motion.p
            variants={{
              hidden: { opacity: 0, y: 14 },
              show: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.7, ease, delay: 0.32 },
              },
            }}
            className="mt-5 max-w-xl text-base leading-7 text-muted"
          >
            {subtitle}
          </motion.p>
        ) : null}
      </div>

      {action ? (
        <motion.div
          variants={{
            hidden: { opacity: 0, y: 12 },
            show: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.65, ease, delay: 0.28 },
            },
          }}
          className="shrink-0"
        >
          {action}
        </motion.div>
      ) : null}
    </motion.header>
  );
}
