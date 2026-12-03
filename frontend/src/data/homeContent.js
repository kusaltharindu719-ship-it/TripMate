/**
 * Curated content and asset configuration for the TripMate Home experience.
 * Missing bespoke photographs leave `photo` as null and specify `expectedAsset`
 * so components render clean thematic fallbacks with zero 404 console noise
 * while remaining ready for drop-in photography.
 */

export const HERO_MEDIA = {
  video: "/videos/sigiriya-cinematic.mp4",
  poster: "/images/sigiriya-cinematic.png",
};

export const HERO_COPY = {
  eyebrow: "EXPLORE SRI LANKA",
  headlineLead: "Your Ultimate",
  headlineAccent: "Sri Lanka",
  headlineEnd: "Travel Companion",
  description:
    "Plan, customize, and book your perfect Sri Lankan getaway — from iconic landmarks to hidden gems, all in one place.",
  benefits: [
    { id: "itineraries", icon: "route", label: "Plan Itineraries" },
    { id: "stays", icon: "bed", label: "Book Stays & Transport" },
    { id: "experiences", icon: "compass", label: "Discover Experiences" },
  ],
};

export const ITINERARY_PREVIEW = [
  { day: "Day 1", place: "Colombo", note: "Coastal arrival" },
  { day: "Day 2", place: "Sigiriya", note: "Ancient citadel" },
  { day: "Day 3", place: "Kandy", note: "Temple & lake" },
  { day: "Day 4", place: "Ella", note: "Highland tea trails" },
];

export const FLOATING_SHOWCASE = {
  stay: {
    label: "STAY PREVIEW",
    title: "Hill-country retreat",
    detail: "Misty veranda & tea slopes",
    photo: "/images/hill-country-lodge.webp",
    expectedAsset: "/images/hill-country-lodge.webp",
  },
  landmark: {
    label: "Cultural Heritage · Central Province",
    title: "Sigiriya Rock Fortress",
    destination: "Sigiriya",
  },
  insight: {
    label: "ISLAND ROUTE INSIGHT",
    title: "Cultural Triangle to Coast",
    detail: "Combine fortresses, hill trains, and southern bays in one ordered itinerary.",
  },
  transport: {
    label: "PRIVATE TRANSPORT",
    title: "Seamless point-to-point transfers",
    detail: "Post route requests and review verified driver bids inside your trip.",
    photo: null,
    expectedAsset: "/images/hero-transport-scenic.webp",
    expectedRatio: "16:10 (640x400)",
    fallbackKind: "transport",
  },
  tools: {
    label: "UNIFIED WORKSPACE",
    title: "Dates, stops & budget",
    detail: "Keep stays, dining & rides aligned.",
  },
};

export const POPULAR_DESTINATIONS = [
  {
    id: "sigiriya",
    name: "Sigiriya",
    category: "Ancient Fortress · Heritage",
    province: "Central Province",
    summary: "Symmetrical royal water gardens rising toward the 5th-century sky citadel.",
    photo: "/images/dest-sigiriya.webp",
    expectedAsset: "/images/dest-sigiriya.webp",
    expectedRatio: "4:5 (800x1000)",
    fallbackKind: "sigiriya",
  },
  {
    id: "ella",
    name: "Ella",
    category: "Scenic Hills · Nature",
    province: "Uva Province",
    summary: "Nine Arches viaducts, cloud-draped ridges, and misty highland rail passes.",
    photo: "/images/dest-ella.webp",
    expectedAsset: "/images/dest-ella.webp",
    expectedRatio: "4:5 (800x1000)",
    fallbackKind: "ella",
  },
  {
    id: "kandy",
    name: "Kandy",
    category: "Culture · Spirituality",
    province: "Central Province",
    summary: "Sacred Tooth Relic sanctuary, lakeside walks, and Kandyan heritage.",
    photo: null,
    expectedAsset: "/images/dest-kandy.webp",
    expectedRatio: "4:5 (800x1000)",
    fallbackKind: "kandy",
  },
  {
    id: "mirissa",
    name: "Mirissa",
    category: "Beaches · Coastal Escapes",
    province: "Southern Province",
    summary: "Palm-lined golden coves, ocean mornings, and relaxed southern horizons.",
    photo: "/images/dest-mirissa.webp",
    expectedAsset: "/images/dest-mirissa.webp",
    expectedRatio: "4:5 (800x1000)",
    fallbackKind: "mirissa",
  },
  {
    id: "galle",
    name: "Galle",
    category: "Colonial Charm · Coastal",
    province: "Southern Province",
    summary: "Seaside granite ramparts, cobblestone lanes, and lighthouse sunsets.",
    photo: null,
    expectedAsset: "/images/dest-galle.webp",
    expectedRatio: "4:5 (800x1000)",
    fallbackKind: "galle",
  },
];

export const IMMERSIVE_EXPERIENCES = [
  {
    id: "wildlife",
    icon: "wildlife",
    title: "Wildlife Safari",
    suggestedDestination: "Yala National Park",
    description:
      "Track wild elephant herds across golden savannah lakesides and protected wetland reserves.",
    photo: null,
    expectedAsset: "/images/exp-wildlife-safari.webp",
    expectedRatio: "4:3 (960x720)",
    fallbackKind: "wildlife",
  },
  {
    id: "tea-country",
    icon: "leaf",
    title: "Tea Country Journey",
    suggestedDestination: "Ella & Nuwara Eliya",
    description:
      "Wind through mist-wrapped terraced tea estates, cool passes, and quiet mountain trails.",
    photo: null,
    expectedAsset: "/images/exp-tea-country.webp",
    expectedRatio: "4:3 (960x720)",
    fallbackKind: "tea",
  },
  {
    id: "surf-beach",
    icon: "wave",
    title: "Surf & Beach Life",
    suggestedDestination: "Mirissa & Weligama",
    description:
      "Catch warm southern reef breaks, explore quiet turquoise bays, and unwind by golden dusk.",
    photo: null,
    expectedAsset: "/images/exp-surf-beach.webp",
    expectedRatio: "4:3 (960x720)",
    fallbackKind: "surf",
  },
  {
    id: "culture-heritage",
    icon: "temple",
    title: "Culture & Heritage",
    suggestedDestination: "Kandy & Anuradhapura",
    description:
      "Explore centuries-old rock citadels, tranquil lake temples, and living Sri Lankan traditions.",
    photo: null,
    expectedAsset: "/images/exp-culture-heritage.webp",
    expectedRatio: "4:3 (960x720)",
    fallbackKind: "heritage",
  },
];

export const PLATFORM_BENEFITS = [
  {
    step: "01",
    icon: "route",
    eyebrow: "ITINERARY BUILDER",
    title: "Plan Your Journey",
    description:
      "Map destinations in visit order, lock travel dates and budgets, and adjust every stop in one connected trip workspace.",
    highlights: ["Ordered destination timeline", "Custom budget & group size"],
  },
  {
    step: "02",
    icon: "dining",
    eyebrow: "STAYS & DINING",
    title: "Discover Stays & Local Dining",
    description:
      "Compare verified boutique accommodations and explore curated restaurants or buffet options aligned with each stop.",
    highlights: ["Room availability check", "Unified trip cart & checkout"],
  },
  {
    step: "03",
    icon: "car",
    eyebrow: "PRIVATE MOBILITY",
    title: "Organize Your Transport",
    description:
      "Create point-to-point transport requests, review incoming driver bids, and keep travel updates close to your plan.",
    highlights: ["Transparent driver bidding", "Track active journey requests"],
  },
];

export const CTA_BANNER = {
  eyebrow: "START YOUR SRI LANKAN ROUTE",
  headlineLead: "Ready to Explore",
  headlineAccent: "Sri Lanka?",
  description:
    "Plan your dream trip, discover new destinations and experience the best of Sri Lanka with TripMate.",
  buttonLabel: "Plan Your Trip Now",
  photo: null,
  expectedAsset: "/images/cta-beach-sunset.webp",
  expectedRatio: "21:9 (1920x820)",
  fallbackKind: "sunset-beach",
};
