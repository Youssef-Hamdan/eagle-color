import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { ScrollThemeController } from "@/components/ScrollThemeController";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "Eagle Color — Usine peinture",
    template: "%s · Eagle Color",
  },
  description:
    "Peintures et revêtements professionnels fabriqués en RDC. Visualisez vos couleurs et explorez nos gammes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      suppressHydrationWarning
      className={`${poppins.variable} ${poppins.className} theme-white h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        {children}
        <ScrollThemeController />
      </body>
    </html>
  );
}
