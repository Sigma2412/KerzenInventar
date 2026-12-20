import { describe, expect, it } from 'vitest';
import { formatPrice } from '../src/domain/format';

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
