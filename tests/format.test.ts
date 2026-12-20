import { describe, expect, it } from 'vitest';
import { formatPrice, parsePrice, priceToInput } from '../src/domain/format';

// Intl verwendet ein geschütztes Leerzeichen vor dem €-Zeichen.
const normalize = (s: string) => s.replace(/\u00a0/g, ' ');

describe('formatPrice', () => {
  it('formatiert ganze Euro-Beträge', () => {
    expect(normalize(formatPrice(200))).toBe('2,00 €');
  });

  it('formatiert Cent-Beträge', () => {
    expect(normalize(formatPrice(250))).toBe('2,50 €');
  });

  it('lehnt Bruchteile von Cent ab', () => {
    expect(() => formatPrice(2.5)).toThrow();
  });
});

describe('parsePrice', () => {
  it.each([
    ['2', 200],
    ['2,5', 250],
    ['2,50', 250],
    ['2.50', 250],
    ['2,50 €', 250],
    [' 0,05 ', 5],
    ['12', 1200],
  ])('liest "%s" als %i Cent', (input, cents) => {
    expect(parsePrice(input)).toBe(cents);
  });

  it.each(['', 'abc', '2,505', '-1', '2,', ',5'])('lehnt "%s" ab', (input) => {
    expect(parsePrice(input)).toBeNull();
  });

  it('wandelt Cent in Eingabetext um', () => {
    expect(priceToInput(250)).toBe('2,50');
  });
});
