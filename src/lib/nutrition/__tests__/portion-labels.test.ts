import { describe, expect, it } from 'vitest';
import { canonicalPortionUnit, formatPortionUnitLabel, formatServingOptionLabel } from '../portion-labels';
import { formatPortionUnit, parseHouseholdServingText, scaleFoodByOption } from '../scaling';
import type { FoodItem } from '@/types/nutrition';

describe('Spanish portion labels', () => {
  it('shows singular, plural, fractions, spoons and sizes in Spanish', () => {
    expect(formatPortionUnitLabel(1, 'cup')).toBe('taza');
    expect(formatPortionUnitLabel(2, 'cups')).toBe('tazas');
    expect(formatPortionUnitLabel(0.5, 'tbsp')).toBe('cucharada');
    expect(formatPortionUnitLabel(2, 'tsp')).toBe('cucharaditas');
    expect(formatPortionUnitLabel(1, 'medium')).toBe('unidad mediana');
    expect(formatPortionUnitLabel(2, 'extra large')).toBe('unidades extra grandes');
    expect(formatPortionUnitLabel(100, 'g')).toBe('g');
    expect(formatPortionUnitLabel(1, 'mi medida')).toBe('mi medida');
  });

  it('retains weight, count and dimensions in serving labels', () => {
    const option = { id: 'cup', unit: 'cup', grams: 158, label: '1 1/2 cups, sliced (237g)' };
    expect(formatServingOptionLabel(option)).toBe('1 1/2 tazas, en rodajas (237g)');
    expect(option.label).toBe('1 1/2 cups, sliced (237g)');
    expect(formatServingOptionLabel({ ...option, label: 'extra large (162g)' })).toBe('unidad extra grande (162g)');
  });

  it('accepts Spanish input and keeps canonical units for matching and calculations', () => {
    expect(canonicalPortionUnit('PORCIÓN')).toBe('serving');
    expect(canonicalPortionUnit('tazas')).toBe('cup');
    expect(formatPortionUnit(2, 'rodajas')).toBe('slices');
    expect(formatPortionUnit(1, 'unidad mediana')).toBe('medium');
    expect(parseHouseholdServingText('1 cup (158g)')).toEqual({ count: 1, unit: 'cup' });
    const food: FoodItem = {
      id: 'rice', name: 'Arroz', source: 'catalog', basis: 'per100g', servingSize: 100,
      servingUnit: 'g', nutrientsPerBasis: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: 0.4 },
      micronutrientsPerBasis: {}, updatedAt: 0,
    };
    const option = { id: 'cup', unit: 'cup', label: 'cup (158g)', grams: 158 };
    const before = scaleFoodByOption(food, 2, option);
    expect(formatServingOptionLabel(option)).toBe('taza (158g)');
    expect(scaleFoodByOption(food, 2, option)).toEqual(before);
    expect(before.effectiveGrams).toBe(316);
    expect(before.macros.calories).toBe(410.8);
    expect(option.unit).toBe('cup');
  });
});
