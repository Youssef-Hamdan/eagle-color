import type { Locale } from "@/i18n/config";

export const company = {
  name: "EAGLE COLOR",
  tagline: {
    fr: "Usine peinture",
    en: "Paint factory",
  },
  homepageTaglines: {
    fr: [
      "Qualité supérieure pour un prix imbattable",
      "Spécialiste de la peinture professionnelle",
      "Résistant, facile à appliquer, finition lisse, couverture.",
    ],
    en: [
      "Superior quality at an unbeatable price",
      "Specialists in professional paint",
      "Durable, easy to apply, smooth finish, coverage.",
    ],
  },
  marqueePhrases: [
    "Qualité des formulations",
    "À l'écoute des professionnels",
    "Des expériences humaines",
    "Savoir-faire et passion",
    "Fabriqué en RDC",
    "Procédés certifiés",
    "Un parcours riche en couleurs",
  ],
  about: [
    {
      id: "presentation",
      title: { fr: "Présentation", en: "About us" },
      summary: {
        fr: "Des peintures haut de gamme, formulées en RDC pour les professionnels.",
        en: "Premium paints, formulated in the DRC for professionals.",
      },
      text: {
        fr: "Depuis sa création, « EAGLE COLOR » met l'accent sur la qualité de ses formulations, ainsi que sur l'écoute et la préservation de sa relation avec les professionnels. Nous privilégions avant tout des expériences humaines, basées sur le savoir-faire de tous nos collaborateurs et leur volonté de répondre au mieux aux attentes des clients. Nous possédons une connaissance approfondie du marché et une expertise métier, motivées principalement par le talent et la passion. Notre parcours, riche en couleurs, innovations et décors, continue d'évoluer aux côtés des professionnels qui nous permettent de progresser. Nos gammes de peintures et revêtements haut de gamme sont fabriquées au Congo RDC, en respectant des normes et des procédés rigoureux et certifiés, afin de maintenir en permanence un niveau de qualité optimal qui répond aux attentes des clients.",
        en: "Since it was founded, Eagle Color has focused on the quality of its formulations, and on listening to and protecting its relationship with professionals. We put human experience first: the skill of our teams and their will to meet customer expectations. We know the market deeply and bring real trade expertise, driven by talent and passion. Our path — rich in color, innovation, and décor — keeps evolving alongside the professionals who help us grow. Our premium paint and coating ranges are manufactured in the DRC to rigorous, certified standards, so quality stays consistently high.",
      },
    },
    {
      id: "ceo",
      title: { fr: "Mot du PDG", en: "A word from the CEO" },
      summary: {
        fr: "Un acteur africain majeur, guidé par le respect et la performance.",
        en: "A leading African player, guided by respect and performance.",
      },
      text: {
        fr: "Fière de son appartenance à la région africaine, la société « EAGLE COLOR » compte aujourd’hui parmi les acteurs les plus importants dans le secteur des revêtements de construction. Elle a su à travers ses années d’expérience se faire une place importante au niveau national et international. Depuis sa création, « EAGLE COLOR » a toujours mis en avant l’importance d’adapter ses ressources humaines et technologiques aux changements de l’environnement national et international. Nous sommes restés fidèles à nos valeurs : le respect, l’intégrité, la créativité, la performance et la citoyenneté. Elles nous guident dans tout ce que nous entreprenons, dans les réponses que nous apportons aux besoins de nos clients, dans le développement de nos collaborateurs et dans le rôle que nous avons à jouer au sein de nos communautés. Nous nous sommes fixés comme principe essentiel d’offrir à nos clients des produits de renommée mondiale et des solutions qui répondent à leurs attentes.",
        en: "Proud of its African roots, Eagle Color is now one of the leading players in construction coatings. Years of experience have earned it a strong place nationally and internationally. From the beginning we have adapted our people and technology to a changing local and global environment. We stay true to our values: respect, integrity, creativity, performance, and citizenship. They guide everything we do — how we meet customer needs, how we develop our teams, and the role we play in our communities. Our core principle is to offer world-class products and solutions that match what our customers expect.",
      },
    },
    {
      id: "quality",
      title: { fr: "Politique Qualité", en: "Quality policy" },
      summary: {
        fr: "La qualité d’abord : amélioration continue, normes certifiées.",
        en: "Quality first: continuous improvement and certified standards.",
      },
      text: {
        fr: "Notre approche de la qualité a pour principe l'amélioration perpétuelle. Elle nous amène chaque jour à prendre en compte les attentes de nos clients afin de garantir leur satisfaction. Nous mettons continuellement en place les efforts nécessaires pour améliorer nos produits et services, ainsi que pour offrir un environnement de travail approprié et sécurisé pour tous nos employés. L'entreprise Eagle Color, dotée d'un système de gestion de la qualité respectant les normes nationales et internationales, souhaite continuer son développement en collaboration avec ses employés et tous ses partenaires du secteur, afin de fournir un service de qualité visant à maintenir les niveaux de performance actuels et à s'adapter à toute évolution du contexte interne et externe.",
        en: "Our quality approach is built on continuous improvement. Every day it means taking customer expectations into account so we can earn their satisfaction. We keep investing in better products and services, and in a safe, suitable workplace for every employee. Eagle Color operates a quality-management system aligned with national and international standards. We intend to keep growing with our people and industry partners, delivering a service that holds current performance and adapts to whatever changes inside or outside the company.",
      },
    },
  ],
  contact: {
    address: "15ème Rue de poids lourds – Kingabwa – Commune Limete",
    phone: "+243 811 023 069",
    email: "info@eagle-color.com",
  },
  hours: [
    {
      days: { fr: "Lundi – Vendredi", en: "Monday – Friday" },
      hours: "09:00 – 19:00",
    },
    {
      days: { fr: "Samedi", en: "Saturday" },
      hours: "09:00 – 12:00",
    },
    {
      days: { fr: "Dimanche", en: "Sunday" },
      hours: { fr: "Fermé", en: "Closed" },
    },
  ],
} as const;

export function localizedHours(locale: Locale) {
  return company.hours.map((row) => ({
    days: row.days[locale],
    hours: typeof row.hours === "string" ? row.hours : row.hours[locale],
  }));
}
