import type { FoodServingOption } from '@/types/nutrition';

// Display translations only. IDs, units and gram weights used for scaling stay canonical.
const forms: ReadonlyArray<readonly [string, string, string, ...string[]]> = [
  ['pc', 'unidad', 'unidades', 'pcs', 'item', 'items', 'each', 'egg', 'eggs'],
  ['piece', 'pieza', 'piezas', 'pieces'],
  ['slice', 'rodaja', 'rodajas', 'slices'],
  ['cup', 'taza', 'tazas', 'cups'],
  ['pack', 'paquete', 'paquetes', 'packs', 'packet', 'packets', 'pkg'],
  ['sachet', 'sobre', 'sobres', 'sachets', 'pouch', 'pouches'],
  ['serving', 'porción', 'porciones', 'servings', 'srv', 'portion', 'portions'],
  ['stick', 'bastón', 'bastones', 'sticks'],
  ['bottle', 'botella', 'botellas', 'bottles', 'btl'],
  ['can', 'lata', 'latas', 'cans'],
  ['bowl', 'bol', 'boles', 'bowls'],
  ['plate', 'plato', 'platos', 'plates'],
  ['whole', 'unidad entera', 'unidades enteras'],
  ['cookie', 'galletita', 'galletitas', 'cookies'],
  ['cracker', 'galleta', 'galletas', 'crackers'],
  ['sandwich', 'sándwich', 'sándwiches', 'sandwiches'],
  ['burger', 'hamburguesa', 'hamburguesas', 'burgers'],
  ['muffin', 'muffin', 'muffins', 'muffins'],
  ['donut', 'dona', 'donas', 'donuts'],
  ['bun', 'panecillo', 'panecillos', 'buns'],
  ['roll', 'panecillo', 'panecillos', 'rolls'],
  ['taco', 'taco', 'tacos', 'tacos'],
  ['scoop', 'medida', 'medidas', 'scoops'],
  ['bar', 'barra', 'barras', 'bars'],
  ['order', 'porción', 'porciones', 'orders'],
  ['fillet', 'filete', 'filetes', 'fillets'],
  ['breast', 'pechuga', 'pechugas', 'breasts'],
  ['thigh', 'muslo', 'muslos', 'thighs'],
  ['link', 'salchicha', 'salchichas', 'links'],
  ['patty', 'medallón', 'medallones', 'patties'],
  ['clove', 'diente', 'dientes', 'cloves'],
  ['stalk', 'tallo', 'tallos', 'stalks'],
  ['leaf', 'hoja', 'hojas', 'leaves'],
  ['bunch', 'atado', 'atados', 'bunches'],
  ['head', 'cabeza', 'cabezas', 'heads'],
  ['strip', 'tira', 'tiras', 'strips'],
  ['wedge', 'gajo', 'gajos', 'wedges'],
  ['sheet', 'lámina', 'láminas', 'sheets'],
  ['container', 'envase', 'envases', 'containers'],
  ['jar', 'frasco', 'frascos', 'jars'],
  ['box', 'caja', 'cajas', 'boxes'],
  ['bag', 'bolsa', 'bolsas', 'bags'],
  ['tub', 'pote', 'potes', 'tubs'],
  ['mug', 'tazón', 'tazones', 'mugs'],
  ['glass', 'vaso', 'vasos', 'glasses'],
  ['small', 'unidad chica', 'unidades chicas', 'sm'],
  ['medium', 'unidad mediana', 'unidades medianas', 'med'],
  ['large', 'unidad grande', 'unidades grandes', 'lg', 'lrg'],
  ['extra large', 'unidad extra grande', 'unidades extra grandes', 'x-large', 'xlarge', 'xl', 'jumbo'],
  ['tbsp', 'cucharada', 'cucharadas', 'tablespoon', 'tablespoons'],
  ['tsp', 'cucharadita', 'cucharaditas', 'teaspoon', 'teaspoons'],
  ['g', 'g', 'g', 'gram', 'grams', 'gramo', 'gramos'],
  ['kg', 'kg', 'kg', 'kilogram', 'kilograms', 'kilogramo', 'kilogramos'],
  ['ml', 'ml', 'ml', 'milliliter', 'milliliters', 'mililitro', 'mililitros'],
  ['l', 'l', 'l', 'liter', 'liters', 'litro', 'litros'],
  ['oz', 'oz', 'oz', 'ounce', 'ounces', 'onza', 'onzas'],
  ['fl oz', 'fl oz', 'fl oz', 'fluid ounce', 'fluid ounces'],
];
const normalize = (s: string) => s.trim().toLocaleLowerCase('es-AR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const canonicalUnits = new Map<string, string>();
const labels = new Map<string, readonly [string, string]>();
for (const [canonical, singular, plural, ...aliases] of forms) {
  for (const text of [canonical, singular, plural, ...aliases]) {
    // 'porción' is shared with order; resolve Spanish input as serving.
    if (!canonicalUnits.has(normalize(text))) canonicalUnits.set(normalize(text), canonical);
    labels.set(normalize(text), [singular, plural]);
  }
}

/** Accept Spanish household units without changing stored conversion keys. */
export function canonicalPortionUnit(unit: string): string {
  return canonicalUnits.get(normalize(unit)) ?? unit.trim();
}

export function formatPortionUnitLabel(amount: number, unit: string): string {
  const pair = labels.get(normalize(unit));
  return pair ? pair[amount > 0 && amount <= 1 ? 0 : 1] : unit;
}

const labelWords: Record<string, string> = {
  chopped: 'picado', sliced: 'en rodajas', diced: 'en cubos', shredded: 'rallado',
  grated: 'rallado', mashed: 'en puré', cooked: 'cocido', raw: 'crudo',
  drained: 'escurrido', packed: 'compactada', unpacked: 'sin compactar',
  whole: 'entero', halves: 'mitades', half: 'mitad', peeled: 'pelado',
  level: 'al ras', heaped: 'colmada', rounded: 'colmada',
};
for (const [canonical, singular, plural, ...aliases] of forms) {
  labelWords[canonical] = singular;
  for (const alias of aliases) labelWords[alias] = /s$/.test(alias) && singular !== plural ? plural : singular;
}
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const labelPattern = new RegExp('\\b(' + Object.keys(labelWords).sort((a, b) => b.length - a.length).map(escapeRegex).join('|') + ')\\b', 'gi');

export function formatServingOptionLabel(option: FoodServingOption): string {
  const label = option.label || option.unit;
  // Keep any weight, count, fraction, and dimensions from the provider label.
  return label.replace(labelPattern, (word) => labelWords[word.toLowerCase()] ?? word);
}
