import type { StartLevel } from "@/api/types";

// The rating behind each level (beginner 800 … expert 2000) is server-side and never shown.
export const START_LEVELS: { value: StartLevel; title: string; description: string }[] = [
  { value: "beginner", title: "Yeni Başlayan", description: "Satranca yeni başladım, taşların nasıl gittiğini öğreniyorum." },
  { value: "easy", title: "Kolay", description: "Kuralları biliyorum, arada bir keyfine oynuyorum." },
  { value: "medium", title: "Orta", description: "Düzenli oynuyorum, basit taktikleri görebiliyorum." },
  { value: "hard", title: "Zor", description: "Kulüpte ya da çevrimiçi ciddi ciddi oynuyorum." },
  { value: "expert", title: "Uzman", description: "Turnuva oynuyorum." },
];

export function isStartLevel(value: unknown): value is StartLevel {
  return typeof value === "string" && START_LEVELS.some((level) => level.value === value);
}
