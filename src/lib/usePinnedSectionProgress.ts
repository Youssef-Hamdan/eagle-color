"use client";

import { useMotionValue, type MotionValue } from "motion/react";
import { useLayoutEffect, type RefObject } from "react";

/**
 * Scroll progress for a taller-than-viewport sticky section.
 *
 * Motion's useScroll maps `["start start", "end end"]` onto the CSS View
 * Timeline `contain` range. A 200vh+ section is never fully contained, so
 * progress can stay at 0 in browsers that accelerate with View Timeline.
 * Measuring against the viewport avoids that.
 */
export function usePinnedSectionProgress(
  target: RefObject<HTMLElement | null>,
): MotionValue<number> {
  const progress = useMotionValue(0);

  useLayoutEffect(() => {
    let stopped = false;
    let waitFrame = 0;
    let scrollFrame = 0;
    let attached: HTMLElement | null = null;
    const scrollers: EventTarget[] = [];
    let observer: ResizeObserver | null = null;

    const measure = () => {
      const node = attached ?? target.current;
      if (!node) return;
      const { top, height } = node.getBoundingClientRect();
      const range = height - window.innerHeight;
      const next = range <= 0 ? (top <= 0 ? 1 : 0) : -top / range;
      progress.set(Math.min(1, Math.max(0, next)));
    };

    const onScroll = () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        measure();
      });
    };

    const bind = (node: HTMLElement) => {
      attached = node;
      scrollers.push(
        window,
        document,
        document.documentElement,
        document.body,
      );
      for (const scroller of scrollers) {
        scroller.addEventListener("scroll", onScroll, { passive: true });
      }
      window.addEventListener("resize", onScroll);
      window.visualViewport?.addEventListener("resize", onScroll);
      window.visualViewport?.addEventListener("scroll", onScroll);
      observer = new ResizeObserver(onScroll);
      observer.observe(node);
      measure();
    };

    let tries = 0;
    const waitForNode = () => {
      if (stopped) return;
      waitFrame = 0;
      const node = target.current;
      if (node) {
        bind(node);
        return;
      }
      tries += 1;
      if (tries > 120) return;
      waitFrame = requestAnimationFrame(waitForNode);
    };

    waitForNode();

    return () => {
      stopped = true;
      cancelAnimationFrame(waitFrame);
      cancelAnimationFrame(scrollFrame);
      for (const scroller of scrollers) {
        scroller.removeEventListener("scroll", onScroll);
      }
      window.removeEventListener("resize", onScroll);
      window.visualViewport?.removeEventListener("resize", onScroll);
      window.visualViewport?.removeEventListener("scroll", onScroll);
      observer?.disconnect();
    };
  }, [progress, target]);

  return progress;
}
