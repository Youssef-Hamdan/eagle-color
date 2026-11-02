import type { Locale } from "@/i18n/config";

export type SceneKind = "room" | "bathroom";

export type InspiredScene = {
  id: string;
  kind: SceneKind;
  src: string;
  maskSrc: string;
  name: { fr: string; en: string };
};

export const inspiredScenes: InspiredScene[] = [
  {
    id: "living-1",
    kind: "room",
    src: "/images/rooms/living-1.jpg",
    maskSrc: "/images/rooms/living-1.mask.png",
    name: { fr: "Salon lumineux", en: "Bright living room" },
  },
  {
    id: "living-2",
    kind: "room",
    src: "/images/rooms/living-2.jpg",
    maskSrc: "/images/rooms/living-2.mask.png",
    name: { fr: "Salon contemporain", en: "Contemporary living room" },
  },
  {
    id: "bedroom-1",
    kind: "room",
    src: "/images/rooms/bedroom-1.jpg",
    maskSrc: "/images/rooms/bedroom-1.mask.png",
    name: { fr: "Chambre", en: "Bedroom" },
  },
  {
    id: "bedroom-2",
    kind: "room",
    src: "/images/rooms/bedroom-2.jpg",
    maskSrc: "/images/rooms/bedroom-2.mask.png",
    name: { fr: "Chambre twin", en: "Twin bedroom" },
  },
  {
    id: "bath-1",
    kind: "bathroom",
    src: "/images/rooms/bath-1.jpg",
    maskSrc: "/images/rooms/bath-1.mask.png",
    name: { fr: "Salle de bain claire", en: "Light bathroom" },
  },
  {
    id: "bath-2",
    kind: "bathroom",
    src: "/images/rooms/bath-2.jpg",
    maskSrc: "/images/rooms/bath-2.mask.png",
    name: { fr: "Salle de bain moderne", en: "Modern bathroom" },
  },
  {
    id: "bath-3",
    kind: "bathroom",
    src: "/images/rooms/bath-3.jpg",
    maskSrc: "/images/rooms/bath-3.mask.png",
    name: { fr: "Salle de bain spa", en: "Spa bathroom" },
  },
];

export function getInspiredScene(id: string | undefined) {
  if (!id) return undefined;
  return inspiredScenes.find((scene) => scene.id === id);
}

export function sceneName(scene: InspiredScene, locale: Locale) {
  return scene.name[locale];
}
