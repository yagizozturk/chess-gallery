import { currentLanguage } from "@/i18n";

// Artist-themed display name suggestions, at most 40 characters:
// tr "<sıfat> <sanatçı>" ("Sessiz Vermeer"), en "<adjective> <artist>" ("Quiet Vermeer").
// The app speaks English only for now (i18n/index.ts); the Turkish ones wait.
const ADJECTIVES: Record<"en" | "tr", readonly string[]> = {
  tr: [
    "Sessiz", "Cesur", "Altın", "Mavi", "Yıldızlı", "Gizemli", "Parlak", "Usta", "Sabırlı", "Meraklı",
    "Kızıl", "Gece", "Şafak", "Zümrüt", "Fildişi", "Pastel", "Çılgın", "Bilge", "Hayalperest", "Gölgeli",
  ],
  en: [
    "Quiet", "Bold", "Golden", "Blue", "Starry", "Mysterious", "Bright", "Master", "Patient", "Curious",
    "Crimson", "Midnight", "Dawn", "Emerald", "Ivory", "Pastel", "Wild", "Wise", "Dreamy", "Shadowed",
  ],
};

// Not the painter of the lessons' painting: a player new to chess finds that name out after the last lesson
// (specs/038-learn-the-basics).
const ARTISTS = [
  "Vermeer", "Rembrandt", "Monet", "Klimt", "Caravaggio", "Turner", "Cassatt", "Botticelli", "Velázquez", "Goya",
  "Cézanne", "Renoir", "Degas", "Van Gogh", "Raphael", "Titian", "Bruegel", "Dürer", "Hamdi Bey", "Seurat",
] as const;

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

export function suggestArtistName(previous?: string): string {
  const adjectives = ADJECTIVES[currentLanguage()];
  let name = `${pick(adjectives)} ${pick(ARTISTS)}`;
  for (let i = 0; i < 5 && name === previous; i++) name = `${pick(adjectives)} ${pick(ARTISTS)}`;
  return name;
}
