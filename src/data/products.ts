import type { Locale } from "@/i18n/config";

export type Product = {
  slug: string;
  name: string;
  category: string;
  family: string;
  familyKey: string;
  image: string;
  datasheetUrl: string;
  description: { fr: string; en: string };
};

export const products: Product[] = [
  {
    slug: "latex-eagle",
    name: "Latex Eagle",
    category: "Latex",
    family: "Premier Produit",
    familyKey: "premier",
    image: "/images/products/product-1.png",
    datasheetUrl: "https://eagle-color.com/Downloads/1/LatexEagle1.1.zip",
    description: {
      fr: "Peinture au latex acrylique, diluable à l'eau, facile à appliquer, séchage rapide. Présente une bonne résistance à l'alcalinité et à l'humidité. Sa composition anti-fongique offre une plus grande durabilité. Produits ininflammables à faible toxicité qui ne nuisent pas à l'environnement. Latex Eagle offre un large spectre de couleurs pour les peintures intérieures et extérieures.",
      en: "Water-dilutable acrylic latex paint, easy to apply, fast drying. Good resistance to alkalinity and humidity. An anti-fungal formulation for greater durability. Non-flammable, low-toxicity, and environmentally considerate. Latex Eagle offers a wide color range for interior and exterior work.",
    },
  },
  {
    slug: "acrylic-eagle",
    name: "Acrylic Eagle (mat, semi-brilliant, brilliant)",
    category: "Acrylic",
    family: "Premier Produit",
    familyKey: "premier",
    image: "/images/products/product-1.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/1/FicheTechnique-ACRYLIC1.2.pdf",
    description: {
      fr: "Peinture au latex acrylique, diluable à l'eau, facile à appliquer, séchage rapide, excellente imperméabilité. Résistance à l'alcalinité, aux intempéries et à l'air marin. Sa composition antifongique présente une plus grande durabilité. Produits ininflammables à faible toxicité qui ne nuisent pas à l'environnement.",
      en: "Water-dilutable acrylic latex paint, easy to apply and fast drying, with excellent waterproofing. Resists alkalinity, weather, and marine air. An anti-fungal formulation for greater durability. Non-flammable, low-toxicity, and environmentally considerate.",
    },
  },
  {
    slug: "couche-de-base",
    name: "Couche de base blanc et transparent Eagle",
    category: "Couche de base",
    family: "Premier Produit",
    familyKey: "premier",
    image: "/images/products/product-1.png",
    datasheetUrl: "https://eagle-color.com/Downloads/1/CoucheDeBase1.3.zip",
    description: {
      fr: "Couche de base blanc, diluable à l'eau, facile à appliquer, séchage rapide, bonne couverture, bonne adhérence aux différents types de surfaces. Sa composition anti-fongique offre une bonne durabilité. Produits ininflammables à faible toxicité qui ne nuisent pas à l'environnement.",
      en: "White primer, water-dilutable, easy to apply, fast drying, with good coverage and adhesion on many surfaces. An anti-fungal formulation for durability. Non-flammable, low-toxicity, and environmentally considerate.",
    },
  },
  {
    slug: "polybond",
    name: "Polybond",
    category: "Poly-bond",
    family: "Premier Produit",
    familyKey: "premier",
    image: "/images/products/product-1.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/1/FicheTechnique-POLYBOND1.4.pdf",
    description: {
      fr: "Peinture extérieure à l'eau à base d'émulsion acrylique modifiée, couche transparente de qualité supérieure. Idéale pour améliorer la brillance et la durabilité des produits d'émulsion extérieurs et intérieurs. Conçue pour résister aux conditions climatiques équatoriales et fournir une finition brillante durable avec une faible accumulation de saleté. Agit comme une barrière contre l'humidité. Idéal comme couche protectrice sur les peintures à émulsion, les techniques de peinture et les systèmes de peinture texturée.",
      en: "Water-based exterior coating from a modified acrylic emulsion — a premium transparent film. It boosts gloss and durability of interior and exterior emulsion products, resists equatorial weather, and keeps a lasting shine with low dirt pick-up. Acts as a moisture barrier and a protective coat over emulsion paints, decorative techniques, and textured systems.",
    },
  },
  {
    slug: "enduit-acrylique-toiture",
    name: "Enduit acrylique pour toiture",
    category: "Water proof",
    family: "Premier Produit",
    familyKey: "premier",
    image: "/images/products/product-1.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/1/FicheTechnique-WATERPROOF1.5.pdf",
    description: {
      fr: "L'enduit acrylique pour toit est une émulsion acrylique destinée principalement à l'imperméabilisation des toitures et à l'étanchéité générale. Facile à manipuler, grande élasticité, permet au matériau de s'allonger et de rester intact sur le béton en cas de fissures dues aux vibrations ou à la température. Bonne adhérence à la plupart des surfaces, bonne résistance aux UV, aux intempéries, à l'eau et à l'humidité. Pontage des fissures. Excellente résistance aux taches.",
      en: "Acrylic roof coating for waterproofing roofs and general sealing. Easy to handle, highly elastic, it stretches and stays intact on concrete if cracks form from vibration or temperature. Adheres to most surfaces, resists UV, weather, water, and humidity. Bridges cracks and resists staining.",
    },
  },
  {
    slug: "mastic-eagle",
    name: "Mastic Eagle",
    category: "Mastic",
    family: "Premier Produit",
    familyKey: "premier",
    image: "/images/products/product-1.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/1/FicheTechnique-MASTIC1.6.pdf",
    description: {
      fr: "Mastic acrylique, prêt à l'emploi, facile à appliquer, séchage rapide, haut pouvoir garnissant et résistance à l'alcalinité. Aucune odeur, bonne adhérence aux différents types de surfaces. Sa composition anti-fongique offre une bonne durabilité. Produits ininflammables à faible toxicité qui ne nuisent pas à l'environnement.",
      en: "Ready-to-use acrylic filler, easy to apply, fast drying, high filling power and alkali resistance. Low odor and good adhesion on many surfaces. An anti-fungal formulation for durability. Non-flammable, low-toxicity, and environmentally considerate.",
    },
  },
  {
    slug: "mastic",
    name: "Mastic",
    category: "Mastic",
    family: "Deuxième produit",
    familyKey: "deuxieme",
    image: "/images/products/product-2.png",
    datasheetUrl: "",
    description: {
      fr: "Mastic acrylique prêt à l'emploi pour la préparation des surfaces. Contactez-nous pour la fiche technique et les conseils d’application.",
      en: "Ready-to-use acrylic filler for surface preparation. Contact us for the datasheet and application advice.",
    },
  },
  {
    slug: "sable-eagle",
    name: "Sable Eagle",
    category: "Sable",
    family: "Deuxième produit",
    familyKey: "deuxieme",
    image: "/images/products/product-2.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/2/FicheTechnique-SABLE2.1.pdf",
    description: {
      fr: "Enduit acrylique texturisable, diluable à l'eau, facile à appliquer, à séchage rapide, haut pouvoir garnissant et résistant à l'alcalinité. Pas d'odeurs, bonne adhérence aux différents types de surfaces. Sa composition anti-fongique offre une bonne durabilité. Produits ininflammables à faible toxicité qui ne nuisent pas à l'environnement.",
      en: "Texturable acrylic coating, water-dilutable, easy to apply, fast drying, high filling power and alkali resistance. Low odor and good adhesion on many surfaces. An anti-fungal formulation for durability. Non-flammable, low-toxicity, and environmentally considerate.",
    },
  },
  {
    slug: "roll",
    name: "Roll",
    category: "ROLL",
    family: "Deuxième produit",
    familyKey: "deuxieme",
    image: "/images/products/product-2.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/2/FicheTechnique-ROLL2.2.pdf",
    description: {
      fr: "Revêtement texturisable styrène-acrylique, diluable à l'eau, facile à appliquer, séchage rapide, haut pouvoir liant. Sa composition anti-fongique lui confère une bonne durabilité. Produits ininflammables à faible toxicité qui ne nuisent pas à l’environnement.",
      en: "Texturable styrene-acrylic coating, water-dilutable, easy to apply, fast drying, with strong binding power. An anti-fungal formulation for durability. Non-flammable, low-toxicity, and environmentally considerate.",
    },
  },
  {
    slug: "latex-blanc-interieur-africa",
    name: "Latex blanc intérieur Africa",
    category: "Latex",
    family: "Troisième Produit",
    familyKey: "africa-latex",
    image: "/images/products/product-3.png",
    datasheetUrl: "",
    description: {
      fr: "Peinture au latex acrylique diluable à l'eau, facile à appliquer avec un séchage rapide. Produit ininflammable à faible toxicité qui ne nuit pas à l'environnement. Une bonne qualité à un prix économique.",
      en: "Water-dilutable acrylic latex paint, easy to apply and fast drying. Non-flammable, low-toxicity, and environmentally considerate. Solid quality at an economical price.",
    },
  },
  {
    slug: "mastic-interieur-africa",
    name: "Mastic intérieur Africa",
    category: "Mastic",
    family: "Quatrième Produit",
    familyKey: "africa-mastic",
    image: "/images/products/product-4.png",
    datasheetUrl: "",
    description: {
      fr: "Mastic acrylique, prêt à l'emploi, facile à appliquer, séchage rapide. Produits ininflammables à faible toxicité qui ne nuisent pas à l'environnement. Une bonne qualité à un prix économique.",
      en: "Ready-to-use acrylic filler, easy to apply, fast drying. Non-flammable, low-toxicity, and environmentally considerate. Solid quality at an economical price.",
    },
  },
  {
    slug: "mastic-interieur-kinpaint",
    name: "Mastic intérieur Kinpaint",
    category: "Mastic",
    family: "Cinquième Produit",
    familyKey: "kinpaint-mastic",
    image: "/images/products/product-5.png",
    datasheetUrl: "",
    description: {
      fr: "Mastic acrylique, prêt à l'emploi, facile à appliquer, séchage rapide. Produits ininflammables à faible toxicité qui ne nuisent pas à l'environnement. Une bonne qualité à un prix économique.",
      en: "Ready-to-use acrylic filler, easy to apply, fast drying. Non-flammable, low-toxicity, and environmentally considerate. Solid quality at an economical price.",
    },
  },
  {
    slug: "latex-blanc-interieur-kinpaint",
    name: "Latex blanc intérieur Kinpaint",
    category: "Latex",
    family: "Sixième Produit",
    familyKey: "kinpaint-latex",
    image: "/images/products/product-6.png",
    datasheetUrl: "",
    description: {
      fr: "Peinture au latex acrylique diluable à l'eau, facile à appliquer avec un séchage rapide. Produit ininflammable à faible toxicité qui ne nuit pas à l'environnement. Une bonne qualité à un prix économique.",
      en: "Water-dilutable acrylic latex paint, easy to apply and fast drying. Non-flammable, low-toxicity, and environmentally considerate. Solid quality at an economical price.",
    },
  },
  {
    slug: "email-synthetique-brillant-eagle",
    name: "Émail synthétique brillant Eagle",
    category: "Email",
    family: "Septième produit",
    familyKey: "email",
    image: "/images/products/product-7.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/7/FicheTechnique-EMAILeagle7.1.pdf",
    description: {
      fr: "Émail synthétique à usage général, à base de résine alkyde, pour peintures architecturales et décoratives sur bois, maçonnerie, acier et autres surfaces. Il sèche pour donner un film très brillant, résistant aux fissures et aux abrasions. Bonne résistance aux intempéries et lavabilité. Émail Eagle offre un large spectre de couleurs pour l’intérieur et l’extérieur.",
      en: "General-purpose alkyd enamel for architectural and decorative work on wood, masonry, steel, and other surfaces. It dries to a high-gloss film that resists cracking and abrasion, with good weather resistance and washability. Eagle enamel offers a wide interior and exterior color range.",
    },
  },
  {
    slug: "undercoat",
    name: "Undercoat",
    category: "Undercoat",
    family: "Septième produit",
    familyKey: "email",
    image: "/images/products/product-7.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/7/FicheTechnique-UNDERCOAT7.2.pdf",
    description: {
      fr: "Sous-couche très opaque et très solide à base de résine alkyde modifiée. Elle dissimule efficacement le substrat et confère une bonne structure de film à l'ensemble du système de revêtement. Recommandée pour les applications intérieures et extérieures sur béton, ciment, amiante et brique, au-dessus de la couche de mastic et sous la couche de finition alkyde.",
      en: "Highly opaque, tough undercoat based on modified alkyd resin. It hides the substrate and builds a sound film for the full coating system. Recommended indoors and outdoors on concrete, cement, asbestos, and brick — over filler and under an alkyd topcoat.",
    },
  },
  {
    slug: "email-blanc-africa",
    name: "Émail blanc Africa",
    category: "Email",
    family: "Huitième Produit",
    familyKey: "africa-email",
    image: "/images/products/product-8.png",
    datasheetUrl: "",
    description: {
      fr: "Émail synthétique économique à usage général, pour peintures architecturales et décoratives sur bois, maçonnerie, acier et autres surfaces. Bonne résistance aux intempéries et lavabilité.",
      en: "Economical general-purpose synthetic enamel for architectural and decorative work on wood, masonry, steel, and other surfaces. Good weather resistance and washability.",
    },
  },
  {
    slug: "zinc-primer",
    name: "Zinc primer (antirouille gris)",
    category: "Antirouille",
    family: "Neuvième Produit",
    familyKey: "zinc",
    image: "/images/products/product-9.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/9/FicheTechnique-antirouilleGRIS9.1.pdf",
    description: {
      fr: "Un antirouille de haute qualité, anti-corrosif, à base de phosphate de zinc pour exposition atmosphérique. Recommandé comme apprêt pour les applications extérieures et intérieures sur les ouvrages en acier : entrepôts, structures, portes et systèmes de lutte contre l'incendie.",
      en: "A high-quality anti-corrosive zinc-phosphate primer for atmospheric exposure. Recommended as a primer indoors and outdoors on steel: warehouses, structures, doors, and fire-protection systems.",
    },
  },
  {
    slug: "antirouille",
    name: "Antirouille",
    category: "Antirouille",
    family: "Dixième Produit",
    familyKey: "antirouille",
    image: "/images/products/product-10.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/10/FicheTechnique-antirouillerouge10.1.pdf",
    description: {
      fr: "Apprêt alkyde à usage général chargé de pigments non toxiques et anticorrosifs pour la protection des surfaces en acier dans des environnements modérément corrosifs. Bon nivellement et bonne couverture, excellente adhérence sur les substrats préparés. Apprêt anticorrosion économique pour les applications générales.",
      en: "General-purpose alkyd primer with non-toxic anti-corrosive pigments for steel in moderately corrosive environments. Good leveling and coverage, excellent adhesion on prepared substrates. An economical anti-corrosion primer for general use.",
    },
  },
  {
    slug: "colle-carrelage-c1-eagle",
    name: "Colle à carrelage C1 Eagle",
    category: "Eagle pro",
    family: "Onzième Produit",
    familyKey: "colle",
    image: "/images/products/product-11.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/11/FicheTechnique-CIMENTCOLLEeagle11.1.pdf",
    description: {
      fr: "Colle à base de ciment, classée C1 selon la norme UNE-EN 12004. Force de liaison élevée et excellente résistance à l'humidité grâce à la qualité de ses liants hydrauliques. Bonne maniabilité, antidérapant, temps ouvert prolongé. La technologie Eagle lui confère de bonnes caractéristiques rhéologiques et un glissement réduit.",
      en: "Cement-based tile adhesive, class C1 (UNE-EN 12004). High bond strength and excellent moisture resistance from its hydraulic binders. Easy to work, slip-resistant, with an extended open time. Eagle technology gives it sound rheology and reduced slip.",
    },
  },
  {
    slug: "kincolle",
    name: "Kincolle",
    category: "Kincolle",
    family: "Onzième Produit",
    familyKey: "colle",
    image: "/images/products/product-11.png",
    datasheetUrl: "",
    description: {
      fr: "Colle professionnelle de la gamme Eagle. Contactez-nous pour la fiche technique et les conseils d’application.",
      en: "Professional adhesive from the Eagle range. Contact us for the datasheet and application advice.",
    },
  },
  {
    slug: "epoxy-flooring-1000-mic",
    name: "Epoxy flooring 1000 MIC Eagle",
    category: "Epoxy",
    family: "Epoxy",
    familyKey: "epoxy",
    image: "/images/products/product-7.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/7/FicheTechnique-EPOXYFLOORING7.2.pdf",
    description: {
      fr: "Le revêtement de sol 1000 est conçu pour une large gamme d'environnements industriels où une solution durable doit protéger le sol et en simplifier l’entretien. Il fournit une surface dense, imperméable, colorée, résistante aux produits chimiques, hygiénique et facile à nettoyer.",
      en: "Flooring 1000 is built for industrial environments that need a durable floor — protection plus easier maintenance. It yields a dense, impermeable, colored surface that resists chemicals, stays hygienic, and cleans easily.",
    },
  },
  {
    slug: "epoxy-primaire-steel-finish",
    name: "Époxy primaire phosphate de zinc — Steel Finish",
    category: "Epoxy",
    family: "Epoxy",
    familyKey: "epoxy",
    image: "/images/products/product-7.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/7/FicheTechnique-STEELFINISH7.2.pdf",
    description: {
      fr: "Époxy primaire à deux composants, à durcissement polyamide, à haut pouvoir garnissant, avec pigment de phosphate de zinc.",
      en: "Two-component polyamide-cured epoxy primer with high build and zinc-phosphate pigment.",
    },
  },
  {
    slug: "epoxy-primaire-steel-primer",
    name: "Époxy primaire phosphate de zinc — Steel Primer",
    category: "Epoxy",
    family: "Epoxy",
    familyKey: "epoxy",
    image: "/images/products/product-7.png",
    datasheetUrl:
      "https://eagle-color.com/Downloads/7/FicheTechnique-STEELPRIMER7.2.pdf",
    description: {
      fr: "Époxy primaire à deux composants, à durcissement polyamide, à haut pouvoir garnissant, avec pigment de phosphate de zinc.",
      en: "Two-component polyamide-cured epoxy primer with high build and zinc-phosphate pigment.",
    },
  },
];

export const productFamilies = [
  {
    key: "premier",
    categories: [
      "Latex",
      "Acrylic",
      "Couche de base",
      "Poly-bond",
      "Water proof",
      "Mastic",
    ],
    image: "/images/products/product-1.png",
  },
  {
    key: "deuxieme",
    categories: ["Mastic", "Sable", "ROLL"],
    image: "/images/products/product-2.png",
  },
  {
    key: "africa-latex",
    categories: ["Latex"],
    image: "/images/products/product-3.png",
  },
  {
    key: "africa-mastic",
    categories: ["Mastic"],
    image: "/images/products/product-4.png",
  },
  {
    key: "kinpaint-mastic",
    categories: ["Mastic"],
    image: "/images/products/product-5.png",
  },
  {
    key: "kinpaint-latex",
    categories: ["Latex"],
    image: "/images/products/product-6.png",
  },
  {
    key: "email",
    categories: ["Email", "Undercoat", "Epoxy"],
    image: "/images/products/product-7.png",
  },
  {
    key: "africa-email",
    categories: ["Email"],
    image: "/images/products/product-8.png",
  },
  {
    key: "zinc",
    categories: ["Antirouille"],
    image: "/images/products/product-9.png",
  },
  {
    key: "antirouille",
    categories: ["Antirouille"],
    image: "/images/products/product-10.png",
  },
  {
    key: "colle",
    categories: ["Eagle pro", "Kincolle"],
    image: "/images/products/product-11.png",
  },
] as const;

export const productCategories = [
  "Latex",
  "Acrylic",
  "Couche de base",
  "Poly-bond",
  "Water proof",
  "Mastic",
  "Sable",
  "ROLL",
  "Email",
  "Undercoat",
  "Epoxy",
  "Antirouille",
  "Eagle pro",
  "Kincolle",
] as const;

export function getProduct(slug: string) {
  return products.find((product) => product.slug === slug);
}

export function productDescription(product: Product, locale: Locale) {
  return product.description[locale];
}
