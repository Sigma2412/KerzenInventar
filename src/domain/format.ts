import type { InventoryNode } from './model';

const priceFormatter = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
});

/** Formatiert einen Preis in Cent als Euro-Betrag, z. B. 250 → "2,50 €". */
export function formatPrice(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new Error(`Preis muss in ganzen Cent angegeben sein: ${cents}`);
  }
  return priceFormatter.format(cents / 100);
}

/**
 * Liest eine Preiseingabe wie "2,50", "2.50", "2" oder "2,50 €" und gibt Cent zurück.
 * Gibt null zurück, wenn die Eingabe kein gültiger Preis ist.
 */
export function parsePrice(input: string): number | null {
  const cleaned = input.replace(/€/g, '').replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [euros = '0', cents = ''] = cleaned.split('.');
  return Number(euros) * 100 + Number(cents.padEnd(2, '0'));
}

/** Preis in Cent als Eingabetext, z. B. 250 → "2,50" */
export function priceToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

/** Anzeigename eines Knotens */
export function nodeLabel(node: InventoryNode): string {
  return node.type === 'price' ? formatPrice(node.priceCents) : node.name;
}
