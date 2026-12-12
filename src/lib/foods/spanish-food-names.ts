import names from '../../../data/food-names-es.json';

const translations: Readonly<Record<string, readonly string[]>> = names;

/** Translate only explicitly reviewed, unbranded foods; retain source names for search. */
export function localizeFoodName<T extends { name: string; brand?: string; aliases?: string[] }>(food: T): T {
  if (food.brand?.trim()) return food;
  const translated = translations[food.name];
  if (!translated) return food;
  const [name, ...aliases] = translated;
  return { ...food, name, aliases: [...new Set([...(food.aliases ?? []), food.name, ...aliases])] };
}
