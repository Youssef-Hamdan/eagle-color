"use client";

import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { getPaintColor } from "@/data/colors";

const STORAGE_KEY = "eagle-color-favorites";
export const MAX_CHOSEN_COLORS = 10;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readRaw() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function parseIds(raw: string) {
  try {
    const parsed = JSON.parse(raw) as unknown;
    const ids = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
    return ids.filter((id) => getPaintColor(id) != null).slice(0, MAX_CHOSEN_COLORS);
  } catch {
    return [];
  }
}

function write(ids: string[]) {
  const next = ids
    .filter((id) => getPaintColor(id) != null)
    .slice(0, MAX_CHOSEN_COLORS);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  emit();
}

export function useFavorites() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "[]");
  const ids = useMemo(() => parseIds(raw), [raw]);
  const full = ids.length >= MAX_CHOSEN_COLORS;

  useEffect(() => {
    const cleaned = parseIds(readRaw());
    try {
      const parsed = JSON.parse(readRaw()) as unknown;
      const stored = Array.isArray(parsed) ? parsed.length : 0;
      if (stored !== cleaned.length) write(cleaned);
    } catch {
      write(cleaned);
    }
  }, []);

  const toggle = useCallback((id: string) => {
    const current = parseIds(readRaw());
    if (current.includes(id)) {
      write(current.filter((item) => item !== id));
      return true;
    }
    if (current.length >= MAX_CHOSEN_COLORS) return false;
    write([...current, id]);
    return true;
  }, []);

  const add = useCallback((id: string) => {
    const current = parseIds(readRaw());
    if (current.includes(id)) return true;
    if (current.length >= MAX_CHOSEN_COLORS) return false;
    write([...current, id]);
    return true;
  }, []);

  const remove = useCallback((id: string) => {
    const current = parseIds(readRaw());
    if (!current.includes(id)) return true;
    write(current.filter((item) => item !== id));
    return true;
  }, []);

  const has = useCallback((id: string) => ids.includes(id), [ids]);

  return { ids, toggle, add, remove, has, full, max: MAX_CHOSEN_COLORS };
}
