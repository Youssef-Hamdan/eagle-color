"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { company, localizedHours } from "@/data/company";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { localePath } from "@/lib/paths";

export function Footer({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  const pathname = usePathname();
  const hours = localizedHours(locale);

  if (pathname.includes("/visualizer") || pathname.includes("/colors")) {
    return null;
  }

  return (
    <footer className="mt-auto bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
        <div>
          <p className="text-sm font-semibold tracking-wide text-cyan uppercase">
            Eagle Color
          </p>
          <p className="mt-2 max-w-xs text-sm leading-6 text-muted">
            {messages.footer.tagline}
          </p>
          <p className="mt-4 text-sm text-foreground">{company.contact.address}</p>
          <p className="mt-1 text-sm text-muted">{company.contact.phone}</p>
          <p className="mt-1 text-sm text-muted">{company.contact.email}</p>
        </div>

        <div>
          <p className="text-sm font-semibold text-foreground">
            {messages.footer.quick}
          </p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-muted">
            <Link href={localePath(locale, "/products")} className="hover:text-foreground">
              {messages.nav.products}
            </Link>
            <Link href={localePath(locale, "/colors")} className="hover:text-foreground">
              {messages.nav.colors}
            </Link>
            <Link href={localePath(locale, "/visualizer")} className="hover:text-foreground">
              {messages.nav.visualizer}
            </Link>
            <Link href={localePath(locale, "/contact")} className="hover:text-foreground">
              {messages.nav.contact}
            </Link>
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-foreground">
            {messages.contact.hours}
          </p>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {hours.map((row) => (
              <li key={row.days} className="flex justify-between gap-4">
                <span>{row.days}</span>
                <span className="text-foreground">{row.hours}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
