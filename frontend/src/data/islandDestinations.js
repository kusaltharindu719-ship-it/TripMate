import { POPULAR_DESTINATIONS } from "./homeContent";

const existing = Object.fromEntries(POPULAR_DESTINATIONS.map(place => [place.id, place]));
const wallpaper = id => `/images/destinations/${id}-wallpaper.webp`;

export const islandDestinations = [
  { ...existing.sigiriya, category: "Ancient fortress", photo: wallpaper("sigiriya") },
  { ...existing.ella, category: "Hill country", photo: wallpaper("ella") },
  { ...existing.mirissa, category: "Southern coast", photo: wallpaper("mirissa") },
  {
    ...existing.kandy,
    category: "Lakeside culture",
    photo: wallpaper("kandy"),
  },
  {
    id: "nuwara-eliya",
    name: "Nuwara Eliya",
    category: "Tea country",
    summary: "Follow winding hill roads through tea estates and cool, misty valleys.",
    photo: wallpaper("nuwara-eliya"),
    fallbackKind: "tea",
  },
  {
    id: "yala",
    name: "Yala",
    category: "Wildlife",
    summary: "Explore dry forests, open scrubland and watering holes on a wildlife safari.",
    photo: wallpaper("yala"),
    fallbackKind: "wildlife",
  },
];
