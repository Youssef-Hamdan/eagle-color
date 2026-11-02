import type { Locale } from "@/i18n/config";
import palette from "@/data/colors.json";

export const colorFamilies = [
  "whites",
  "neutrals",
  "reds",
  "oranges",
  "yellows",
  "greens",
  "blues",
  "purples",
] as const;

export type ColorFamily = (typeof colorFamilies)[number];

type PaletteEntry = { name: string; hex: string };

const familyKeyMap: Record<string, ColorFamily> = {
  Whites: "whites",
  Neutrals: "neutrals",
  Reds: "reds",
  Oranges: "oranges",
  Yellows: "yellows",
  Greens: "greens",
  Blues: "blues",
  Purples: "purples",
};

export type PaintColor = {
  id: string;
  hex: string;
  family: ColorFamily;
  name: { fr: string; en: string };
};

export const paintColors: PaintColor[] = (() => {
  const grouped = palette as Record<string, PaletteEntry[]>;
  const colors: PaintColor[] = [];
  let index = 1;
  for (const jsonKey of Object.keys(familyKeyMap)) {
    const family = familyKeyMap[jsonKey];
    for (const entry of grouped[jsonKey] ?? []) {
      colors.push({
        id: `EC-${String(index).padStart(4, "0")}`,
        hex: entry.hex,
        family,
        name: { fr: entry.name, en: entry.name },
      });
      index += 1;
    }
  }
  return colors;
})();

export function getPaintColor(idOrHex: string) {
  const value = idOrHex.trim();
  return paintColors.find(
    (color) =>
      color.id.toLowerCase() === value.toLowerCase() ||
      color.hex.toLowerCase() === value.toLowerCase(),
  );
}

export function colorName(color: PaintColor, locale: Locale) {
  return color.name[locale];
}

export function hexToHsl(hex: string) {
  const value = hex.replace("#", "");
  const r = Number.parseInt(value.slice(0, 2), 16) / 255;
  const g = Number.parseInt(value.slice(2, 4), 16) / 255;
  const b = Number.parseInt(value.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h *= 60;
  }
  return { h, s, l };
}

export function dutchBoyFamily(hex: string): ColorFamily {
  const { h, s, l } = hexToHsl(hex);
  if (l > 0.9 && s < 0.15) return "whites";
  if (s < 0.2 && l <= 0.9) return "neutrals";
  if (h >= 345 || h < 16) return "reds";
  if (h < 46) return "oranges";
  if (h < 71) return "yellows";
  if (h < 161) return "greens";
  if (h < 261) return "blues";
  return "purples";
}

export function sortBySpectrum(colors: PaintColor[]) {
  const order = colorFamilies;
  return [...colors].sort((a, b) => {
    const famA = order.indexOf(a.family);
    const famB = order.indexOf(b.family);
    if (famA !== famB) return famA - famB;
    const ha = hexToHsl(a.hex);
    const hb = hexToHsl(b.hex);
    if (ha.l !== hb.l) return hb.l - ha.l;
    return ha.s - hb.s;
  });
}

export function groupByFamily(colors: PaintColor[]) {
  const groups = Object.fromEntries(
    colorFamilies.map((family) => [family, [] as PaintColor[]]),
  ) as Record<ColorFamily, PaintColor[]>;
  for (const color of colors) groups[color.family].push(color);
  for (const family of colorFamilies) {
    groups[family] = sortBySpectrum(groups[family]);
  }
  return groups;
}
