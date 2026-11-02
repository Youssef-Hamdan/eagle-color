"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  inspiredScenes,
  sceneName,
  type SceneKind,
} from "@/data/rooms";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { localePath } from "@/lib/paths";

export function InspiredGallery({
  locale,
  messages,
  compact = false,
  showUpload = false,
  colorId,
  onSelect,
  onUpload,
}: {
  locale: Locale;
  messages: Messages;
  compact?: boolean;
  showUpload?: boolean;
  colorId?: string;
  onSelect?: (src: string) => void;
  onUpload?: () => void;
}) {
  const [kind, setKind] = useState<SceneKind | "all">("all");
  const scenes = useMemo(
    () =>
      kind === "all"
        ? inspiredScenes
        : inspiredScenes.filter((scene) => scene.kind === kind),
    [kind],
  );

  const filters = [
    ["all", messages.inspired.all],
    ["room", messages.inspired.rooms],
    ["bathroom", messages.inspired.baths],
  ] as const;

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setKind(value)}
            className={`rounded-full px-3 py-1.5 text-sm transition ${
              kind === value
                ? "bg-cyan text-white"
                : "border border-line bg-surface text-muted hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        className={`mt-5 grid gap-4 ${
          compact
            ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
            : "sm:grid-cols-2 lg:grid-cols-3"
        }`}
      >
        {scenes.map((scene) => {
          const title = sceneName(scene, locale);
          const className =
            "group overflow-hidden rounded-2xl border border-line bg-background text-left shadow-sm transition hover:-translate-y-1 hover:border-cyan/50";
          const body = (
            <>
              <div
                className={`overflow-hidden bg-surface-2 ${compact ? "aspect-[4/3]" : "aspect-[5/4]"}`}
              >
                <Image
                  src={scene.src}
                  alt={title}
                  width={1200}
                  height={960}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  sizes="(max-width: 768px) 50vw, 33vw"
                />
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="text-sm font-medium text-foreground">
                  {title}
                </span>
                <span className="text-xs text-cyan">{messages.inspired.paint}</span>
              </div>
            </>
          );

          if (onSelect) {
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => onSelect(scene.src)}
                className={className}
              >
                {body}
              </button>
            );
          }

          return (
            <Link
              key={scene.id}
              href={localePath(
                locale,
                `/visualizer?image=${scene.id}${colorId ? `&color=${colorId}` : ""}`,
              )}
              className={className}
            >
              {body}
            </Link>
          );
        })}

        {showUpload ? (
          onUpload ? (
            <button
              type="button"
              onClick={onUpload}
              className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan/50 bg-surface px-4 py-6 text-center transition hover:border-cyan"
            >
              <span className="text-sm font-medium text-foreground">
                {messages.inspired.uploadTitle}
              </span>
              <span className="text-xs text-muted">
                {messages.inspired.uploadHint}
              </span>
            </button>
          ) : (
            <Link
              href={localePath(locale, "/visualizer?upload=1")}
              className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan/50 bg-surface px-4 py-6 text-center transition hover:border-cyan"
            >
              <span className="text-sm font-medium text-foreground">
                {messages.inspired.uploadTitle}
              </span>
              <span className="text-xs text-muted">
                {messages.inspired.uploadHint}
              </span>
            </Link>
          )
        ) : null}
      </div>
    </div>
  );
}
