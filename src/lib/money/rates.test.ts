import { expect, it } from 'vitest';
import { convert, originalOf, rateBetween, rateOf, rateText, type DayRates } from './rates';

const day: DayRates = { id: '2026-12-29', at: 0, rates: { USD: 1, EUR: 0.9, EGP: 51.82, JPY: 155, KWD: 0.307 } };

it("goes from one currency to another, with each one's decimals", () => {
	const rate = rateBetween(day, 'EUR', 'EGP')!;
	expect(rate).toBeCloseTo(57.578, 3);
	expect(convert(85000, 'EGP', 'EUR', rate)).toBe(1476);
	expect(convert(1550, 'JPY', 'EUR', rateBetween(day, 'EUR', 'JPY')!)).toBe(900);
	expect(convert(900, 'EUR', 'JPY', rateBetween(day, 'JPY', 'EUR')!)).toBe(1550);
	expect(convert(307, 'KWD', 'USD', rateBetween(day, 'USD', 'KWD')!)).toBe(100);
	expect(rateOf(85000, 'EGP', 1700, 'EUR')).toBe(50);
});

it('without the rate of either one, nothing is made up', () => {
	expect(rateBetween(undefined, 'EUR', 'EGP')).toBeUndefined();
	expect(rateBetween(day, 'EUR', 'XXX')).toBeUndefined();
});

it('tells it with a number that makes sense', () => {
	expect(rateText(57.578, 'EGP', 'EUR')).toBe('1 EUR = 57,58 EGP');
	expect(rateText(0.86432, 'GBP', 'EUR')).toBe('1 EUR = 0,8643 GBP');
	expect(rateText(1.06639, 'USD', 'EUR')).toBe('1 EUR = 1,0664 USD');
	expect(rateText(0.0058, 'EUR', 'JPY')).toBe('1 EUR = 172,41 JPY');
});

it("doesn't show an original amount that no longer matches", () => {
	const original = { currency: 'EGP', amount: 85000, rate: 57, total: 1476 };
	expect(originalOf({ original }, 1476)).toBe(original);
	expect(originalOf({ original }, 2000)).toBeUndefined();
	expect(originalOf({ original: null }, 0)).toBeUndefined();
});
