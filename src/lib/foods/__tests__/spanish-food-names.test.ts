import { describe, expect, it } from 'vitest';
import { localizeFoodName } from '../spanish-food-names';

describe('Spanish generic food names', () => {
  it('keeps nutrition and provenance, and searches in both languages', () => {
    const original = {
      id: 'usda:171287', name: 'Whole Egg (Raw)', region: 'US',
      aliases: ['eggs'], nutrientsPerBasis: { calories: 143, protein: 12.6 },
    };
    const food = localizeFoodName(original);
    expect(food.name).toBe('Huevo entero (crudo)');
    expect(food.aliases).toEqual(expect.arrayContaining(['Whole Egg (Raw)', 'eggs', 'huevos']));
    expect(food.id).toBe(original.id);
    expect(food.region).toBe('US');
    expect(food.nutrientsPerBasis).toBe(original.nutrientsPerBasis);
    expect(localizeFoodName(food)).toBe(food);
  });

  it('uses everyday Argentine names and retains preparation', () => {
    expect(localizeFoodName({ name: 'Carrots (Raw)' }).name).toBe('Zanahoria (cruda)');
    expect(localizeFoodName({ name: 'Bananas (Raw)' }).name).toBe('Banana (cruda)');
    expect(localizeFoodName({ name: 'Strawberries (Raw)' }).name).toBe('Frutilla (cruda)');
    expect(localizeFoodName({ name: 'Avocados, California (Raw)' }).name).toBe('Palta de California (cruda)');
  });

  it('leaves brands and unreviewed variants unchanged', () => {
    const branded = { name: 'Carrots (Raw)', brand: 'Example' };
    const unknown = { name: 'Carrots with unknown sauce' };
    expect(localizeFoodName(branded)).toBe(branded);
    expect(localizeFoodName(unknown)).toBe(unknown);
  });
});
