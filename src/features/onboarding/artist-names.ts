// Artist-themed display name suggestions: "<adjective> <artist>", at most 40 characters.
const ADJECTIVES = [
  "Sessiz", "Cesur", "Altın", "Mavi", "Yıldızlı", "Gizemli", "Parlak", "Usta", "Sabırlı", "Meraklı",
  "Kızıl", "Gece", "Şafak", "Zümrüt", "Fildişi", "Pastel", "Çılgın", "Bilge", "Hayalperest", "Gölgeli",
];

const ARTISTS = [
  "Vermeer", "Rembrandt", "Monet", "Klimt", "Caravaggio", "Turner", "Hokusai", "Botticelli", "Velázquez", "Goya",
  "Cézanne", "Renoir", "Degas", "Van Gogh", "Rafael", "Tiziano", "Bruegel", "Dürer", "Hamdi Bey", "Seurat",
];

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

export function suggestArtistName(previous?: string): string {
  for (let i = 0; i < 5; i++) {
    const name = `${pick(ADJECTIVES)} ${pick(ARTISTS)}`;
    if (name !== previous) return name;
  }
  return `${pick(ADJECTIVES)} ${pick(ARTISTS)}`;
}
