import { normalizeForScoring, tokenizeQuery } from '@/lib/foods/fts-query';
import type { FoodItem } from '@/types/nutrition';

const connectingWords = new Set(['a', 'al', 'con', 'de', 'del', 'en', 'la', 'las', 'los', 'y']);

const ingredientNames: Readonly<Record<string, string>> = {
  'choclo': 'sweet corn',
  'frutilla': 'strawberry',
  'frutillas': 'strawberry',
  'morrón': 'bell pepper',
  'palta': 'avocado',
  'porotos negros': 'black beans',
  'zapallo anco': 'butternut squash',
  'zapallito': 'zucchini',
};

const ingredientFallbacks = new Map(
  Object.entries(ingredientNames).map(([name, fallback]) => [tokenizeQuery(name).join(' '), fallback])
);

export function getArgentineIngredientFallback(query: string): string | undefined {
  return ingredientFallbacks.get(tokenizeQuery(query).join(' '));
}

function getQueryTerms(query: string): string[] {
  return tokenizeQuery(query).filter((term) => !connectingWords.has(term));
}

function matchesArgentineFood(item: FoodItem, terms: string[]): boolean {
  if (item.region !== 'AR' || terms.length === 0) return false;
  const text = [item.name, item.brand, ...(item.aliases ?? [])].filter(Boolean).join(' ');
  const names = normalizeForScoring(text).split(' ');
  return terms.every((term) => names.some((name) =>
    name.startsWith(term) || (name.length >= 4 && (term === name + 's' || term === name + 'es'))
  ));
}

export function hasArgentineFoodMatch(items: FoodItem[], query: string): boolean {
  const terms = getQueryTerms(query);
  return items.some((item) => matchesArgentineFood(item, terms));
}

export function prioritizeArgentineFoods(items: FoodItem[], query: string): FoodItem[] {
  const terms = getQueryTerms(query);
  const localMatches: FoodItem[] = [];
  const customFoods: FoodItem[] = [];
  const others: FoodItem[] = [];
  for (const item of items) {
    if (item.source === 'custom_food' || item.source === 'custom_barcode') {
      customFoods.push(item);
      continue;
    }
    if (matchesArgentineFood(item, terms)) {
      localMatches.push(item);
      continue;
    }
    others.push(item);
  }
  return [...customFoods, ...localMatches, ...others];
}
