import type { Metadata } from "next";
import PaintVisualizer from "@/components/PaintVisualizer";
import { getInspiredScene } from "@/data/rooms";
import { getMessages } from "@/i18n/messages";
import { resolveLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return { title: getMessages(locale).visualizer.title };
}

export default async function VisualizerPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    color?: string | string[];
    image?: string | string[];
    upload?: string | string[];
  }>;
}) {
  const locale = await resolveLocale(params);
  const messages = getMessages(locale);
  const query = await searchParams;
  const rawColor = Array.isArray(query.color) ? query.color[0] : query.color;
  const rawImage = Array.isArray(query.image) ? query.image[0] : query.image;
  const rawUpload = Array.isArray(query.upload) ? query.upload[0] : query.upload;
  const scene = getInspiredScene(rawImage);

  return (
    <div className="w-full">
      <PaintVisualizer
        key={`${rawColor ?? "none"}-${scene?.id ?? "none"}-${rawUpload ?? "0"}`}
        locale={locale}
        messages={messages}
        preferredColorId={rawColor}
        initialImageSrc={scene?.src}
        initialMaskSrc={scene?.maskSrc}
        startUpload={rawUpload === "1"}
      />
    </div>
  );
}
