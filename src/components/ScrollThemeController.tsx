"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const THEME_SELECTOR =
  "[data-scroll-theme], [data-scroll-theme-light], [data-scroll-theme-dark]";
const DEFAULT_THEME = "theme-white";
export const THEME_VISIBLE_RATIO = 0.82;

function themeFrom(el: Element | null) {
  if (!el) return null;
  return (
    el.getAttribute("data-scroll-theme") ||
    el.getAttribute("data-scroll-theme-light") ||
    el.getAttribute("data-scroll-theme-dark")
  );
}

export function isThemeNodeActive(node: HTMLElement, triggerY: number) {
  const top = node.getBoundingClientRect().top;
  if (node.getAttribute("data-scroll-theme-when") === "visible") {
    return top <= window.innerHeight * THEME_VISIBLE_RATIO;
  }
  return top <= triggerY;
}

export function applyTheme(theme: string) {
  const html = document.documentElement;
  const stale = [...html.classList].filter(
    (className) => className.startsWith("theme-") && className !== theme,
  );
  for (const className of stale) html.classList.remove(className);
  html.classList.add(theme);
}

export function ScrollThemeController() {
  const pathname = usePathname();

  useEffect(() => {
    let frame = 0;

    const pick = () => {
      const nodes = [
        ...document.querySelectorAll<HTMLElement>(THEME_SELECTOR),
      ];
      if (!nodes.length) {
        applyTheme(DEFAULT_THEME);
        return;
      }

      const triggerY = window.innerHeight * 0.06;
      let active: HTMLElement | null = null;
      for (const node of nodes) {
        if (isThemeNodeActive(node, triggerY)) active = node;
      }

      const theme = themeFrom(active ?? nodes[0]) ?? DEFAULT_THEME;
      applyTheme(theme);
    };

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        pick();
      });
    };

    pick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      applyTheme(DEFAULT_THEME);
    };
  }, [pathname]);

  return null;
}
