"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  colorFamilies,
  colorName,
  getPaintColor,
  groupByFamily,
  paintColors,
  sortBySpectrum,
  type ColorFamily,
  type PaintColor,
} from "@/data/colors";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { localePath } from "@/lib/paths";
import { useFavorites } from "@/lib/favorites";
import { VisualizerPalette } from "@/components/VisualizerPalette";

type ZoomState = {
  color: PaintColor;
  x: number;
  y: number;
};

export function ColorExplorer({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Messages;
}) {
  const router = useRouter();
  const [family, setFamily] = useState<ColorFamily | "all">("all");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [familiesOpen, setFamiliesOpen] = useState(false);
  const [selected, setSelected] = useState<PaintColor | null>(null);
  const [zoom, setZoom] = useState<ZoomState | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [limitMessage, setLimitMessage] = useState(false);
  const { ids, has, add, full } = useFavorites();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return paintColors.filter((color) => {
      if (family !== "all" && color.family !== family) return false;
      if (!q) return true;
      return (
        color.id.toLowerCase().includes(q) ||
        color.hex.toLowerCase().includes(q) ||
        color.name.fr.toLowerCase().includes(q) ||
        color.name.en.toLowerCase().includes(q)
      );
    });
  }, [family, query]);

  const groups = useMemo(() => groupByFamily(filtered), [filtered]);
  const searching = query.trim().length > 0;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setZoom(null);
        setInfoOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openZoom = (color: PaintColor, target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    setSelected(color);
    setInfoOpen(false);
    setZoom({
      color,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  const addToPalette = (color: PaintColor) => {
    setSelected(color);
    setLimitMessage(!add(color.id));
  };

  const setTrayColor = useCallback((hex: string) => {
    setSelected(getPaintColor(hex) ?? null);
  }, []);

  const openVisualizer = () => {
    const colorId = selected
      ? ids.includes(selected.id)
        ? selected.id
        : ids[0]
      : ids[0];
    if (!colorId) return;
    router.push(localePath(locale, `/visualizer?color=${colorId}`));
  };

  return (
    <div className="flex h-[calc(100dvh-var(--header-h))] flex-col overflow-hidden bg-background">
      <div className="flex flex-wrap items-center gap-1 border-b border-cyan/30 bg-cyan/10 px-3 py-2 sm:px-5">
        <button
          type="button"
          onClick={() => {
            setSearchOpen((open) => !open);
            setFamiliesOpen(false);
          }}
          className={`inline-flex h-9 items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.12em] uppercase sm:gap-2 sm:px-3 sm:text-xs sm:tracking-[0.14em] ${
            searchOpen ? "bg-indigo text-white" : "text-indigo hover:bg-white/70"
          }`}
        >
          <SearchIcon />
          {messages.colors.searchColor}
        </button>
        <button
          type="button"
          onClick={() => {
            setFamiliesOpen((open) => !open);
            setSearchOpen(false);
          }}
          className={`inline-flex h-9 items-center gap-1.5 px-2 text-[10px] font-semibold tracking-[0.12em] uppercase sm:gap-2 sm:px-3 sm:text-xs sm:tracking-[0.14em] ${
            familiesOpen || family !== "all"
              ? "bg-indigo text-white"
              : "text-indigo hover:bg-white/70"
          }`}
        >
          <PaletteIcon />
          {messages.colors.colorFamilies}
        </button>
        <button
          type="button"
          onClick={() => {
            setFamily("all");
            setQuery("");
            setSearchOpen(false);
            setFamiliesOpen(false);
          }}
          className={`inline-flex h-9 items-center px-2 text-[10px] font-semibold tracking-[0.12em] uppercase sm:px-3 sm:text-xs sm:tracking-[0.14em] ${
            family === "all" && !query
              ? "bg-indigo text-white"
              : "text-indigo hover:bg-white/70"
          }`}
        >
          {messages.colors.allColors}
        </button>
      </div>

      {searchOpen ? (
        <div className="border-b border-line bg-background px-4 py-3 sm:px-6">
          <label className="block">
            <span className="sr-only">{messages.colors.search}</span>
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={messages.colors.search}
              className="h-11 w-full border border-line bg-surface px-4 text-sm text-foreground outline-none focus:border-cyan"
            />
          </label>
        </div>
      ) : null}

      {familiesOpen ? (
        <div className="flex flex-wrap gap-2 border-b border-line bg-background px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setFamily("all")}
            className={`h-8 px-3 text-xs font-semibold tracking-wide uppercase ${
              family === "all"
                ? "bg-indigo text-white"
                : "border border-line text-muted hover:text-foreground"
            }`}
          >
            {messages.products.all}
          </button>
          {colorFamilies.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFamily(item)}
              className={`h-8 px-3 text-xs font-semibold tracking-wide uppercase ${
                family === item
                  ? "bg-indigo text-white"
                  : "border border-line text-muted hover:text-foreground"
              }`}
            >
              {messages.families[item]}
            </button>
          ))}
        </div>
      ) : null}

      {limitMessage ? (
        <p className="border-b border-orange/40 bg-orange/10 px-4 py-2 text-sm text-orange">
          {messages.colors.limit}
        </p>
      ) : null}

      <div className="relative min-h-0 flex-1 overflow-auto px-4 py-6 sm:px-6">
        {filtered.length === 0 ? (
          <p className="text-sm text-muted">{messages.colors.empty}</p>
        ) : searching ? (
          <SwatchGrid
            colors={sortBySpectrum(filtered)}
            pickedIds={ids}
            onPick={openZoom}
          />
        ) : (
          <div className="space-y-8">
            {colorFamilies.map((item) => {
              if (family !== "all" && family !== item) return null;
              const colors = groups[item];
              if (colors.length === 0) return null;
              return (
                <ToneSection key={item} title={messages.families[item]}>
                  <SwatchGrid
                    colors={colors}
                    pickedIds={ids}
                    onPick={openZoom}
                  />
                </ToneSection>
              );
            })}
          </div>
        )}
      </div>

      {zoom ? (
        <ColorZoom
          locale={locale}
          messages={messages}
          color={zoom.color}
          x={zoom.x}
          y={zoom.y}
          picked={has(zoom.color.id)}
          full={full}
          infoOpen={infoOpen}
          onInfo={() => setInfoOpen((open) => !open)}
          onAdd={() => addToPalette(zoom.color)}
          onClose={() => {
            setZoom(null);
            setInfoOpen(false);
          }}
        />
      ) : null}

      <VisualizerPalette
        locale={locale}
        messages={messages}
        color={selected?.hex ?? ""}
        onChange={setTrayColor}
        allowFallback={false}
        showAddLink={false}
        autoSelect={false}
        onVisualize={ids.length > 0 ? openVisualizer : undefined}
      />
    </div>
  );
}

function ToneSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold tracking-[0.18em] text-foreground uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function SwatchGrid({
  colors,
  pickedIds,
  onPick,
}: {
  colors: PaintColor[];
  pickedIds: string[];
  onPick: (color: PaintColor, target: HTMLElement) => void;
}) {
  return (
    <div
      className="grid gap-1"
      style={{ gridTemplateColumns: "repeat(auto-fill, minmax(40px, 1fr))" }}
    >
      {colors.map((color) => {
        const picked = pickedIds.includes(color.id);
        return (
          <button
            key={color.id}
            type="button"
            onClick={(event) => onPick(color, event.currentTarget)}
            title={`${color.name.en} · ${color.id}`}
            className={`aspect-square w-full transition hover:z-10 hover:scale-110 hover:shadow-lg ${
              picked ? "ring-2 ring-cyan ring-offset-1 z-10" : ""
            }`}
            style={{ backgroundColor: color.hex }}
          />
        );
      })}
    </div>
  );
}

function ColorZoom({
  locale,
  messages,
  color,
  x,
  y,
  picked,
  full,
  infoOpen,
  onInfo,
  onAdd,
  onClose,
}: {
  locale: Locale;
  messages: Messages;
  color: PaintColor;
  x: number;
  y: number;
  picked: boolean;
  full: boolean;
  infoOpen: boolean;
  onInfo: () => void;
  onAdd: () => void;
  onClose: () => void;
}) {
  // Center the card on the swatch but keep it on screen
  const cardWidth = 240;
  const cardHeight = 160;
  const left = Math.min(window.innerWidth - cardWidth / 2 - 16, Math.max(cardWidth / 2 + 16, x));
  const top = Math.min(window.innerHeight - cardHeight / 2 - 16, Math.max(cardHeight / 2 + 80, y));

  return (
    <>
      <button
        type="button"
        aria-label={messages.colors.close}
        className="fixed inset-0 z-40 cursor-default bg-transparent"
        onClick={onClose}
      />
      <div
        className="color-zoom pointer-events-auto fixed z-50 w-[240px] bg-background px-4 pb-4 pt-16 shadow-[0_8px_30px_rgba(0,0,0,0.12)] rounded-sm"
        style={{ left, top }}
        role="dialog"
        aria-label={colorName(color, locale)}
      >
        <div
          className="absolute left-1/2 top-0 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-sm"
          style={{ backgroundColor: color.hex }}
        />
        
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onAdd}
            disabled={!picked && full}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-lg text-muted transition hover:border-cyan hover:text-cyan disabled:opacity-40"
            aria-label={
              picked ? messages.colors.inPalette : messages.colors.addToPalette
            }
            title={
              picked ? messages.colors.inPalette : messages.colors.addToPalette
            }
          >
            {picked ? "✓" : "+"}
          </button>
          
          <div className="min-w-0 flex-1 px-2 text-center">
            <p className="truncate text-xs font-bold tracking-widest text-foreground uppercase">
              {colorName(color, locale)}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-muted">{color.id}</p>
          </div>
          
          <button
            type="button"
            onClick={onInfo}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition ${
              infoOpen
                ? "border-indigo bg-indigo text-white"
                : "border-line text-muted hover:border-foreground hover:text-foreground"
            }`}
            aria-label={messages.colors.colorInfo}
            title={messages.colors.colorInfo}
          >
            i
          </button>
        </div>
        
        {infoOpen ? (
          <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-3 text-[10px]">
            <div>
              <dt className="font-semibold text-muted uppercase tracking-wider">{messages.colors.family}</dt>
              <dd className="mt-0.5 text-foreground">
                {messages.families[color.family]}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-muted uppercase tracking-wider">{messages.colors.hex}</dt>
              <dd className="mt-0.5 font-mono text-foreground">{color.hex}</dd>
            </div>
          </dl>
        ) : null}
      </div>
    </>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M20 20l-3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PaletteIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 3a9 9 0 1 0 0 18h1.2a2.4 2.4 0 0 0 2.1-3.6 2.4 2.4 0 0 1 2.1-3.6H19a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="7.5" cy="10" r="1" fill="currentColor" />
      <circle cx="10.5" cy="7.2" r="1" fill="currentColor" />
      <circle cx="14.5" cy="7.8" r="1" fill="currentColor" />
      <circle cx="8.2" cy="13.8" r="1" fill="currentColor" />
    </svg>
  );
}
