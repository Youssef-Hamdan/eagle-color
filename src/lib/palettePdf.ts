import { jsPDF } from "jspdf";
import { colorName, hexToHsl, type PaintColor } from "@/data/colors";
import { company } from "@/data/company";
import type { Locale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";

function hexToRgb(hex: string) {
  const value = hex.replace("#", "");
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

const LOGO_SRC = "/images/eagle-horiz.png";
let logoPromise: Promise<HTMLImageElement> | null = null;

function loadLogo() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("logo"));
  }
  if (!logoPromise) {
    logoPromise = new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        logoPromise = null;
        reject(new Error("logo"));
      };
      img.src = LOGO_SRC;
    });
  }
  return logoPromise;
}

function formatDate(locale: Locale) {
  return new Intl.DateTimeFormat(locale === "fr" ? "fr-CD" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export async function downloadPalettePdf(
  colors: PaintColor[],
  locale: Locale,
  messages: Messages,
) {
  if (colors.length === 0) return;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  const indigo = { r: 40, g: 40, b: 40 };
  const cyan = { r: 35, g: 107, b: 193 };
  const muted = { r: 115, g: 115, b: 115 };
  const headerH = 34;

  let logo: HTMLImageElement | null = null;
  try {
    logo = await loadLogo();
  } catch {
    logo = null;
  }

  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageW, headerH, "F");
  doc.setFillColor(cyan.r, cyan.g, cyan.b);
  doc.rect(0, headerH, pageW, 1.2, "F");

  if (logo) {
    const logoH = 18;
    const logoW = logoH * (logo.naturalWidth / logo.naturalHeight);
    doc.addImage(logo, "PNG", 14, (headerH - logoH) / 2, logoW, logoH);
  } else {
    doc.setTextColor(indigo.r, indigo.g, indigo.b);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text(company.name, 16, 18);
  }

  doc.setTextColor(indigo.r, indigo.g, indigo.b);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(formatDate(locale), pageW - 16, 14, { align: "right" });
  doc.text(`${colors.length} / 10`, pageW - 16, 20, { align: "right" });

  doc.setTextColor(indigo.r, indigo.g, indigo.b);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(messages.visualizer.myPalette, 16, 50);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(muted.r, muted.g, muted.b);
  doc.setFontSize(9);
  doc.text(messages.visualizer.palettePdfSubtitle, 16, 57);

  const cols = 2;
  const gap = 6;
  const left = 16;
  const top = 64;
  const cardW = (pageW - left * 2 - gap) / cols;
  const cardH = 36;
  const swatchW = 28;

  colors.forEach((color, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = left + col * (cardW + gap);
    const y = top + row * (cardH + gap);
    const rgb = hexToRgb(color.hex);
    const hsl = hexToHsl(color.hex);

    doc.setDrawColor(230, 228, 236);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, cardW, cardH, 1.2, 1.2, "FD");

    doc.setFillColor(rgb.r, rgb.g, rgb.b);
    doc.rect(x, y, swatchW, cardH, "F");

    const textX = x + swatchW + 5;
    doc.setTextColor(indigo.r, indigo.g, indigo.b);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(colorName(color, locale).toUpperCase(), textX, y + 10, {
      maxWidth: cardW - swatchW - 9,
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(muted.r, muted.g, muted.b);
    doc.text(color.id, textX, y + 17);
    doc.text(color.hex.toUpperCase(), textX, y + 23);
    doc.text(messages.families[color.family], textX, y + 29);

    doc.setFontSize(7);
    doc.text(
      `H ${Math.round(hsl.h)}°  S ${Math.round(hsl.s * 100)}%  L ${Math.round(hsl.l * 100)}%`,
      textX,
      y + 33,
    );
  });

  doc.setFillColor(indigo.r, indigo.g, indigo.b);
  doc.rect(0, pageH - 22, pageW, 22, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text(company.contact.address, 16, pageH - 13);
  doc.text(
    `${company.contact.phone}  ·  ${company.contact.email}`,
    16,
    pageH - 7,
  );
  doc.text("eagle-color.com", pageW - 16, pageH - 10, { align: "right" });

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`eagle-color-palette-${stamp}.pdf`);
}
