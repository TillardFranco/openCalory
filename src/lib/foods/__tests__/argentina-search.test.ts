import { describe, expect, it } from 'vitest';
import { getArgentineIngredientFallback, hasArgentineFoodMatch, prioritizeArgentineFoods } from '@/lib/foods/argentina-search';
import type { FoodItem } from '@/types/nutrition';

function food(id: string, name: string, region: string, overrides?: Partial<FoodItem>): FoodItem {
  return {
    id, name, region, source: 'catalog', basis: 'per100g', servingSize: 100, servingUnit: 'g',
    nutrientsPerBasis: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
    micronutrientsPerBasis: {},
    updatedAt: 0,
    ...overrides,
  };
}

describe('Argentina food search', () => {
  it('ranks relevant local foods and keeps custom foods and unrelated matches in their expected order', () => {
    const imported = food('imported', 'Alfajor blanco', 'ES');
    const unrelated = food('unrelated', 'Chocolate Arcor', 'AR');
    const local = food('local', 'Alfajor de maicena', 'AR', { brand: 'Havanna' });
    const custom = food('custom', 'Mi alfajor', 'GLOBAL', { source: 'custom_food' });
    expect(prioritizeArgentineFoods([imported, unrelated, local, custom], 'alfajores')).toEqual([
      custom, local, imported, unrelated,
    ]);
    expect(hasArgentineFoodMatch([unrelated, local], 'alfajor havanna')).toBe(true);
    expect(hasArgentineFoodMatch([unrelated, local], 'alfajor arcor')).toBe(false);
  });

  it('accepts Argentine spellings with or without accents for common ingredients', () => {
    expect(getArgentineIngredientFallback('morrón')).toBe('bell pepper');
    expect(getArgentineIngredientFallback('MORRON')).toBe('bell pepper');
    expect(getArgentineIngredientFallback('alfajor de maicena')).toBeUndefined();
  });
});
