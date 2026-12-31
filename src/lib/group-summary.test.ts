import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import type { Expense, Group, Payment } from './db';
import { groupSummary } from './group-summary';

const group: Group = { id: 'g', name: 'Cenas', currency: 'EUR', createdAt: 0 };
const expense = (title: string, date: string, createdAt: number) =>
	({ title, date, createdAt, paidBy: 'a', splits: { a: 500, b: 500 } }) as unknown as Expense;
const expenses = [expense('Taxi', '2026-11-28', 1), expense('', '2026-12-27', 2)];
const payments = [{ from: 'b', to: 'a', amount: 300, date: '2026-12-01', createdAt: 3 }] as unknown as Payment[];
const nameOf = (id: string) => ({ a: 'Alba', b: 'Mati' })[id] ?? '¿?';

const debts = [{ from: 'b', to: 'a', amount: 700 }];
const all = { group, expenses, payments, debts, nameOf, detailed: true };

it('pone primero las deudas, y gastos y pagos del más nuevo al más antiguo', () => {
	const text = groupSummary(all).replace(/\u00a0/g, ' ');
	const [name, date, ...rest] = text.split('\n');
	expect(name).toBe('Cenas');
	expect(date).toMatch(/^Cuentas a \d{2}\/\d{2}\/\d{4}$/);
	expect(rest).toEqual([
		'',
		'Para quedar en paz:',
		'Mati paga 7,00 € a Alba',
		'',
		'Gastado: 20,00 €',
		'27/12/2026 · Gasto, 10,00 € (pagó Alba)',
		'01/12/2026 · Mati pagó 3,00 € a Alba',
		'28/11/2026 · Taxi, 10,00 € (pagó Alba)'
	]);
	expect(groupSummary({ ...all, debts: [] })).toContain('Estáis en paz');
	// Without details, it ends at the total.
	expect(groupSummary({ ...all, detailed: false }).split('\n').at(-1)).toMatch(/^Gastado: 20,00/);
});
