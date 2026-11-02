"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { localePath } from "@/lib/paths";

const links = [
  { href: "/products", key: "products" },
  { href: "/colors", key: "colors" },
  { href: "/contact", key: "contact" },
] as const;

const menuLinks = [
  { href: "/products", key: "products" },
  { href: "/colors", key: "colors" },
  { href: "/visualizer", key: "visualizer" },
  { href: "/contact", key: "contact" },
] as const;

const LIGHT_BG_LOGO = "/images/Eagle Logo vertical.svg";
const DARK_BG_LOGO = "/images/vertical white text.svg";

function useLightBackgroundLogo(isHome: boolean) {
  const [onLight, setOnLight] = useState(!isHome);

  useEffect(() => {
    const html = document.documentElement;

    const sync = () => {
      const hero = document.querySelector("[data-hero]");
      const overHero = hero
        ? hero.getBoundingClientRect().bottom > 96
        : false;
      const lightTheme = html.classList.contains("theme-white");
      setOnLight(lightTheme && !overHero);
    };

    sync();
    const observer = new MutationObserver(sync);
    observer.observe(html, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [isHome]);

  return onLight;
}

export function Header({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isHome =
    pathname === localePath(locale) || pathname === `${localePath(locale)}/`;
  const lightLogo = useLightBackgroundLogo(isHome);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (href: string) => {
    const full = localePath(locale, href);
    return pathname === full || pathname.startsWith(`${full}/`);
  };

  return (
    <>
      {isHome ? null : (
        <div aria-hidden className="h-[var(--header-h)] shrink-0" />
      )}
      <header className="pointer-events-none fixed inset-[var(--hero-inset)] z-40">
        <div className="flex items-start justify-between gap-3 p-3 sm:p-4">
          <Link
            href={localePath(locale)}
            className="pointer-events-auto flex shrink-0 items-start"
            onClick={() => setOpen(false)}
          >
            <Image
              src={lightLogo ? LIGHT_BG_LOGO : DARK_BG_LOGO}
              alt="Eagle Color"
              width={1320}
              height={800}
              className="h-16 w-auto object-contain object-left-top sm:h-20 lg:h-24"
              priority
            />
          </Link>

          <div className="pointer-events-auto flex items-center gap-2">
            <nav className="flex items-center gap-0.5 rounded-2xl bg-background/90 p-1 pl-2 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-md sm:pl-3">
              <div className="max-lg:hidden flex items-center">
                {links.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={localePath(locale, link.href)}
                      className={`whitespace-nowrap px-3 py-2 text-sm transition ${
                        active
                          ? "font-medium text-foreground"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {messages.nav[link.key]}
                    </Link>
                  );
                })}
              </div>
              <Link
                href={localePath(locale, "/visualizer")}
                className="inline-flex h-10 items-center rounded-xl bg-orange px-3.5 text-sm font-medium text-white transition hover:brightness-110 sm:px-4"
              >
                {messages.nav.visualizer}
              </Link>
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-foreground lg:hidden"
                aria-expanded={open}
                aria-label={open ? messages.nav.closeMenu : messages.nav.openMenu}
                onClick={() => setOpen((value) => !value)}
              >
                <span className="sr-only">
                  {open ? messages.nav.closeMenu : messages.nav.openMenu}
                </span>
                <span className="flex flex-col gap-1.5">
                  <span
                    className={`block h-px w-4 bg-current transition ${open ? "translate-y-[3.5px] rotate-45" : ""}`}
                  />
                  <span
                    className={`block h-px w-4 bg-current transition ${open ? "scale-x-0 opacity-0" : ""}`}
                  />
                  <span
                    className={`block h-px w-4 bg-current transition ${open ? "-translate-y-[3.5px] -rotate-45" : ""}`}
                  />
                </span>
              </button>
            </nav>
          </div>
        </div>

        {open ? (
          <nav className="pointer-events-auto mx-3 mt-2 rounded-2xl border border-line bg-background px-3 py-3 shadow-lg lg:hidden">
            <div className="flex flex-col text-sm">
              {menuLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={localePath(locale, link.href)}
                    className={`rounded-md px-2 py-2.5 ${
                      active
                        ? "font-medium text-foreground"
                        : "text-muted hover:text-foreground"
                    }`}
                    onClick={() => setOpen(false)}
                  >
                    {messages.nav[link.key]}
                  </Link>
                );
              })}
            </div>
          </nav>
        ) : null}
      </header>
    </>
  );
}
