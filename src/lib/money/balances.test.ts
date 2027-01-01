import { describe, expect, it } from 'vitest';
import { computeBalances, simplifyDebts, splitByShares, splitEvenly, totalOf } from './balances';
import { amountProblem, formatMoney, parseMoney, toInput } from './money';

describe('splitEvenly', () => {
	it('splits €10 among 3 without losing the cent', () => {
		const splits = splitEvenly(1000, ['a', 'b', 'c']);
		expect(totalOf(splits)).toBe(1000);
		expect(Object.values(splits).sort()).toEqual([333, 333, 334]);
	});
	it("doesn't depend on the order of the people", () => {
		expect(splitEvenly(1000, ['a', 'b', 'c'], 'x')).toEqual(splitEvenly(1000, ['c', 'a', 'b'], 'x'));
	});
	it("doesn't always give the cent to the same person", () => {
		const lucky = new Set(
			Array.from({ length: 50 }, (_, i) => {
				const splits = splitEvenly(1000, ['a', 'b', 'c'], `gasto-${i}`);
				return Object.keys(splits).find((id) => splits[id] === 334);
			})
		);
		expect(lucky.size).toBe(3);
	});
	it('always adds up to the total', () => {
		for (let total = 1; total < 300; total++) {
			for (let n = 1; n < 9; n++) {
				const ids = Array.from({ length: n }, (_, i) => `p${i}`);
				expect(totalOf(splitEvenly(total, ids, `${total}`))).toBe(total);
			}
		}
	});
});

describe('splitByShares', () => {
	it('a couple counts as two', () => {
		expect(splitByShares(10000, { ana: 1, bea: 1, carla: 2 })).toEqual({ ana: 2500, bea: 2500, carla: 5000 });
	});
	it("whoever counts as zero doesn't pay", () => {
		expect(splitByShares(900, { ana: 1, bea: 0, carla: 2 })).toEqual({ ana: 300, carla: 600 });
		expect(splitByShares(900, { ana: 0 })).toEqual({});
	});
	it('always adds up to the total and nobody is off by a whole cent', () => {
		for (let total = 1; total < 200; total++) {
			const shares = { a: 1 + (total % 3), b: 2, c: 5, d: total % 4 };
			const sum = Object.values(shares).reduce((x, y) => x + y, 0);
			const splits = splitByShares(total, shares, `${total}`);
			expect(totalOf(splits)).toBe(total);
			for (const [id, part] of Object.entries(splits)) {
				expect(Math.abs(part - (total * shares[id as 'a']) / sum)).toBeLessThan(1);
			}
		}
	});
});

describe('balances', () => {
	const people = ['ana', 'bea', 'carla'];
	it('whoever pays is owed money', () => {
		const balances = computeBalances(
			people,
			[{ paidBy: 'ana', splits: { ana: 1000, bea: 1000, carla: 1000 } }],
			[]
		);
		expect(Object.fromEntries(balances)).toEqual({ ana: 2000, bea: -1000, carla: -1000 });
	});
	it('a payment settles the debt', () => {
		const balances = computeBalances(
			people,
			[{ paidBy: 'ana', splits: { ana: 500, bea: 500 } }],
			[{ from: 'bea', to: 'ana', amount: 500 }]
		);
		expect([...balances.values()]).toEqual([0, 0, 0]);
		expect(simplifyDebts(balances)).toEqual([]);
	});
	it('the suggested payments leave everyone at zero, with n-1 at most', () => {
		for (let round = 0; round < 200; round++) {
			const ids = Array.from({ length: 2 + (round % 7) }, (_, i) => `p${i}`);
			const expenses = ids.map((paidBy, i) => ({
				paidBy,
				splits: splitEvenly(((round + 1) * 7919 * (i + 3)) % 50000, ids.slice(i % 2), `${round}${i}`)
			}));
			const balances = computeBalances(ids, expenses, []);
			expect([...balances.values()].reduce((a, b) => a + b, 0)).toBe(0);
			const debts = simplifyDebts(balances);
			expect(debts.length).toBeLessThan(ids.length);
			const after = computeBalances(ids, expenses, debts);
			expect([...after.values()].every((v) => v === 0)).toBe(true);
		}
	});
});

describe('amounts', () => {
	it.each([
		['12', 1200],
		['12,5', 1250],
		['12.50', 1250],
		['1.234', 123400],
		['1.234,50', 123450],
		['1234,5', 123450],
		['0,01', 1],
		['0,125', null],
		['1.234.50', null],
		['-5', null],
		['', null],
		['abc', null]
	])('%s', (text, expected) => expect(parseMoney(text, 'EUR')).toBe(expected));
	it('respects currencies without decimals', () => {
		expect(parseMoney('1500', 'JPY')).toBe(1500);
		expect(['12,', '12.', ',5', '.50', ','].map((text) => parseMoney(text, 'EUR'))).toEqual([1200, 1200, 50, 50, null]);
		expect(parseMoney('15,5', 'JPY')).toBeNull();
		expect(toInput(1500, 'JPY')).toBe('1500');
		expect(parseMoney('1,250', 'KWD')).toBe(1250);
		expect(parseMoney('1.234,500', 'KWD')).toBe(1234500);
		for (const n of [1, 999, 1250, 1234567]) expect(parseMoney(toInput(n, 'KWD'), 'KWD')).toBe(n);
		expect(toInput(0, 'JPY')).toBe('0');
		// In another browser it would have no decimals.
		expect(formatMoney(123450, 'PKR')).toMatch(/^1234,50/);
		expect(formatMoney(1234, 'HUF')).toMatch(/^1234\s/);
	});
	it('there and back', () => {
		for (const n of [1, 99, 100, 1999, 123456]) expect(parseMoney(toInput(n, 'EUR'), 'EUR')).toBe(n);
	});
});

describe('limit on amounts', () => {
	it('takes 9 digits and no more, not counting decimals or dots', () => {
		expect(parseMoney('999.999.999,99', 'EUR')).toBe(99_999_999_999);
		expect(parseMoney('0999999999', 'EUR')).toBe(99_999_999_900);
		expect(parseMoney('1000000000', 'EUR')).toBeNull();
		expect(parseMoney('1.000.000.000', 'JPY')).toBeNull();
	});
	it('says whether it is too big or not understood', () => {
		expect(amountProblem('1.000.000.000,50', 'EUR')).toContain('demasiado grande');
		expect(amountProblem('999.999.999,99', 'EUR')).not.toContain('demasiado grande');
		for (const text of ['', '0', 'x', '12,5,']) expect(amountProblem(text, 'EUR')).toContain('Escribe un importe');
		expect(amountProblem('12,50', 'JPY')).toContain('1250.');
	});
});
