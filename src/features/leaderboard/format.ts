/** A coin count with the language's thousands separator: 2,840 (en), 2.840 (tr). */
export function formatCoins(coins: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(coins);
}
