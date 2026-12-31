import { expect, it } from 'vitest';
import { allCurrencies, currencyOf, findCurrencies } from './currencies';

const codes = (query: string) => findCurrencies(query).map((f) => f.currency.code);

it('has every one in use, with no repeats and with its name', () => {
	const all = allCurrencies();
	expect(all.length).toBeGreaterThan(150);
	expect(new Set(all.map((c) => c.code)).size).toBe(all.length);
	for (const c of all) {
		expect(c.name, c.code).not.toBe(c.code);
		expect(c.countries.length, c.code).toBeGreaterThan(0);
		expect(c.symbol, c.code).toBeTruthy();
	}
	expect(currencyOf('EGP')).toMatchObject({ name: 'Libra egipcia', countries: ['Egipto'] });
});

it('keeps the ones that could already be chosen', () => {
	const all = allCurrencies().map((c) => c.code);
	expect(all).toEqual(expect.arrayContaining(['EUR', 'USD', 'GBP', 'CHF', 'JPY', 'EGP', 'MAD']));
});

it('can be searched by name, code and country', () => {
	expect(codes('tailandia')).toEqual(['THB']);
	expect(findCurrencies('tailandia')[0].country).toBe('Tailandia');
	expect(codes('EGP')).toEqual(['EGP']);
	expect(codes('egip')).toEqual(['EGP']);
	expect(codes('japon')[0]).toBe('JPY');
	expect(codes('india')[0]).toBe('INR');
	expect(codes('dolar')[0]).toBe('USD');
	expect(codes('libra')[0]).toBe('GBP');
	expect(codes('estados unidos')).toContain('USD');
	for (const query of ['eeuu', 'EE.UU.', 'ee uu']) expect(codes(query)).toEqual(['USD']);
	expect(codes('inglaterra')).toEqual(['GBP']);
	expect(codes('espana')).toEqual(['EUR']);
	expect(codes('xyzw')).toEqual([]);
});
