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
