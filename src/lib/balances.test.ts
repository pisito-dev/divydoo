import { describe, expect, it } from 'vitest';
import { computeBalances, simplifyDebts, splitEvenly, totalOf } from './balances';
import { parseMoney, toInput } from './money';

describe('splitEvenly', () => {
	it('reparte 10 € entre 3 sin perder el céntimo', () => {
		const splits = splitEvenly(1000, ['a', 'b', 'c']);
		expect(totalOf(splits)).toBe(1000);
		expect(Object.values(splits).sort()).toEqual([333, 333, 334]);
	});
	it('no depende del orden de las personas', () => {
		expect(splitEvenly(1000, ['a', 'b', 'c'], 'x')).toEqual(splitEvenly(1000, ['c', 'a', 'b'], 'x'));
	});
	it('no le da siempre el céntimo a la misma persona', () => {
		const lucky = new Set(
			Array.from({ length: 50 }, (_, i) => {
				const splits = splitEvenly(1000, ['a', 'b', 'c'], `gasto-${i}`);
				return Object.keys(splits).find((id) => splits[id] === 334);
			})
		);
		expect(lucky.size).toBe(3);
	});
	it('siempre suma el total', () => {
		for (let total = 1; total < 300; total++) {
			for (let n = 1; n < 9; n++) {
				const ids = Array.from({ length: n }, (_, i) => `p${i}`);
				expect(totalOf(splitEvenly(total, ids, `${total}`))).toBe(total);
			}
		}
	});
});

describe('saldos', () => {
	const people = ['ana', 'bea', 'carla'];
	it('quien paga queda a favor', () => {
		const balances = computeBalances(
			people,
			[{ paidBy: 'ana', splits: { ana: 1000, bea: 1000, carla: 1000 } }],
			[]
		);
		expect(Object.fromEntries(balances)).toEqual({ ana: 2000, bea: -1000, carla: -1000 });
	});
	it('un pago salda la deuda', () => {
		const balances = computeBalances(
			people,
			[{ paidBy: 'ana', splits: { ana: 500, bea: 500 } }],
			[{ from: 'bea', to: 'ana', amount: 500 }]
		);
		expect([...balances.values()]).toEqual([0, 0, 0]);
		expect(simplifyDebts(balances)).toEqual([]);
	});
	it('los pagos propuestos dejan a todos a cero, con n-1 como máximo', () => {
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

describe('importes', () => {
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
	it('respeta monedas sin decimales', () => {
		expect(parseMoney('1500', 'JPY')).toBe(1500);
		expect(parseMoney('15,5', 'JPY')).toBeNull();
		expect(toInput(1500, 'JPY')).toBe('1500');
	});
	it('ida y vuelta', () => {
		for (const n of [1, 99, 100, 1999, 123456]) expect(parseMoney(toInput(n, 'EUR'), 'EUR')).toBe(n);
	});
});
