"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { colorName, getPaintColor } from "@/data/colors";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { MAX_CHOSEN_COLORS, useFavorites } from "@/lib/favorites";
import { localePath } from "@/lib/paths";
import { downloadPalettePdf } from "@/lib/palettePdf";

export function VisualizerPalette({
  locale,
  messages,
  color,
  preferredColorId,
  onChange,
  onDownload,
  onVisualize,
  allowFallback = true,
  showAddLink = true,
  autoSelect = true,
}: {
  locale: Locale;
  messages: Messages;
  color: string;
  preferredColorId?: string;
  onChange: (hex: string) => void;
  onDownload?: () => void;
  onVisualize?: () => void;
  allowFallback?: boolean;
  showAddLink?: boolean;
  autoSelect?: boolean;
}) {
  const { ids, remove } = useFavorites();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  const chosen = useMemo(
    () => ids.map((id) => getPaintColor(id)).filter((item) => item != null),
    [ids],
  );
  const fallback = useMemo(
    () =>
      ["EC-0001", "EC-0002", "EC-0003", "EC-0004"]
        .map((id) => getPaintColor(id))
        .filter((item) => item != null),
    [],
  );
  const display = useMemo(() => {
    if (chosen.length > 0) return chosen;
    return allowFallback ? fallback : [];
  }, [allowFallback, chosen, fallback]);
  const usingFallback = allowFallback && chosen.length === 0;

  useEffect(() => {
    if (!ready || !autoSelect) return;
    if (display.length === 0) {
      if (color) onChange("");
      return;
    }
    const currentInPalette = display.some(
      (item) => item.hex.toLowerCase() === color.toLowerCase(),
    );
    if (currentInPalette) return;

    const preferredMatch = preferredColorId
      ? display.find((item) => item.id === preferredColorId)
      : undefined;
    const next = (preferredMatch ?? display[0]).hex;
    if (next.toLowerCase() !== color.toLowerCase()) onChange(next);
  }, [autoSelect, color, display, onChange, preferredColorId, ready]);

  const radius = { borderRadius: 10 };
  const actionBtn =
    "inline-flex shrink-0 items-center justify-center gap-1 text-center text-[10px] font-semibold tracking-wide text-white uppercase transition hover:brightness-110 disabled:pointer-events-none disabled:opacity-35 h-11 min-w-0 flex-1 px-2 md:h-20 md:min-w-[108px] md:flex-none md:flex-col md:px-4 md:text-[11px]";

  return (
    <div className="shrink-0 border-t border-line bg-background px-3 py-2.5 sm:px-6 sm:py-3">
      <p className="mb-3 text-sm font-medium text-foreground">
        {messages.visualizer.myPalette}
        <span className="ml-2 text-xs font-normal text-muted">
          {messages.colors.chooseCount.replace(
            "{count}",
            String(chosen.length),
          )}
        </span>
      </p>

      {!ready ? (
        <div className="h-20 bg-surface" style={radius} />
      ) : (
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1">
            {display.map((item) => {
              const selected = color.toLowerCase() === item.hex.toLowerCase();
              if (selected) {
                return (
                  <div
                    key={item.id}
                    className="flex h-14 min-w-[150px] shrink-0 overflow-hidden border bg-background md:h-20 md:min-w-[200px]"
                    style={{ ...radius, borderColor: item.hex }}
                  >
                    <span
                      className="block h-full w-14 shrink-0 md:w-20"
                      style={{ backgroundColor: item.hex }}
                    />
                    <div
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${item.hex} 15%, transparent)`,
                      }}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold tracking-wide text-foreground uppercase">
                          {colorName(item, locale)}
                        </p>
                        <p className="truncate text-[11px] text-muted">{item.id}</p>
                      </div>
                      {usingFallback ? null : (
                        <button
                          type="button"
                          onClick={() => remove(item.id)}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-foreground/60 transition hover:bg-foreground/10 hover:text-foreground"
                          aria-label={messages.visualizer.removeColor}
                          title={messages.visualizer.removeColor}
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  title={`${colorName(item, locale)} · ${item.id}`}
                  onClick={() => onChange(item.hex)}
                  className="h-14 w-14 shrink-0 border border-line md:h-20 md:w-20"
                  style={{ ...radius, backgroundColor: item.hex }}
                />
              );
            })}

            {showAddLink && chosen.length < MAX_CHOSEN_COLORS ? (
              <Link
                href={localePath(locale, "/colors")}
                className="flex h-14 min-w-[5.5rem] shrink-0 flex-col items-center justify-center gap-1 border-2 border-dashed border-cyan bg-cyan/10 px-2 text-cyan transition hover:bg-cyan hover:text-white md:h-20 md:min-w-[108px] md:px-3"
                style={radius}
              >
                <span className="text-2xl leading-none">+</span>
                <span className="text-center text-[11px] font-semibold tracking-wide uppercase">
                  {messages.visualizer.addColor}
                </span>
              </Link>
            ) : null}
          </div>

          <div className="flex w-full shrink-0 items-center gap-2 md:w-auto">
            {onVisualize ? (
              <button
                type="button"
                onClick={onVisualize}
                className={`${actionBtn} bg-cyan`}
                style={radius}
                aria-label={messages.colors.openVisualizer}
                title={messages.colors.openVisualizer}
              >
                <VisualizeIcon />
                {messages.visualizer.visualizeCta}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                if (usingFallback || chosen.length === 0) return;
                void downloadPalettePdf(chosen, locale, messages);
              }}
              disabled={usingFallback || chosen.length === 0}
              className={`${actionBtn} bg-cyan`}
              style={radius}
              aria-label={messages.visualizer.downloadPalette}
              title={messages.visualizer.downloadPalette}
            >
              <DownloadIcon />
              {messages.visualizer.downloadPdfCta}
            </button>
            {onDownload ? (
              <button
                type="button"
                onClick={onDownload}
                className={`${actionBtn} bg-indigo`}
                style={radius}
                aria-label={messages.visualizer.downloadImageCta}
                title={messages.visualizer.downloadImageCta}
              >
                <ImageDownloadIcon />
                {messages.visualizer.downloadImageCta}
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

function VisualizeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="4"
        y="5"
        width="16"
        height="14"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="M9 14.5 14.5 9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="15.5" cy="8.5" r="1.25" fill="currentColor" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ImageDownloadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="3"
        y="5"
        width="18"
        height="14"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d="m7 15 3.2-3.5 2.3 2.4L16 10l4 5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
