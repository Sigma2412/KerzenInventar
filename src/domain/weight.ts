import { formatWeight } from './format';
import { getDescendants, type TreeIndex } from './tree';

export interface WeightRange {
  min: number;
  max: number;
}

/**
 * Kleinstes und größtes Gewicht aller Items unterhalb einer Kategorie. Wie bei den Summen zählen
 * nur Items im Sortiment. undefined, wenn bei keinem ein Gewicht eingetragen ist.
 */
export function weightRange(index: TreeIndex, id: string): WeightRange | undefined {
  let range: WeightRange | undefined;
  for (const node of getDescendants(index, id)) {
    if (node.type !== 'item' || node.discontinued || node.weightGrams === undefined) continue;
    const grams = node.weightGrams;
    range = range
      ? { min: Math.min(range.min, grams), max: Math.max(range.max, grams) }
      : { min: grams, max: grams };
  }
  return range;
}

/** z. B. "Gewicht: min. 12 g, max. 85 g", bei nur einem Wert "Gewicht: 12 g" */
export function formatWeightRange({ min, max }: WeightRange): string {
  return min === max
    ? `Gewicht: ${formatWeight(min)}`
    : `Gewicht: min. ${formatWeight(min)}, max. ${formatWeight(max)}`;
}
