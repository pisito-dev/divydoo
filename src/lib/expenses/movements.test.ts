import { expect, it } from 'vitest';
import { createCatalog } from './category';
import type { Expense, Payment } from '../db';
import { byMonth, movementsOf, spentIn } from './movements';

const expense = (id: string, date: string, more: Partial<Expense> = {}): Expense => ({
	id, groupId: 'g', title: 'Cena', date, createdAt: 1, paidBy: 'ana', splitMode: 'equal', splits: { ana: 600, bea: 400 }, shares: {}, ...more
} as Expense);
const payment = (id: string, from: string, to: string): Payment => ({ id, groupId: 'g', from, to, amount: 400, currency: 'EUR', date: '2026-12-02', createdAt: 2 });
const context = {
	me: { id: 'ana', name: 'Ana', groupId: 'g', createdAt: 0 },
	catalog: createCatalog(),
	nameOf: (id: string) => ({ ana: 'Ana', bea: 'Bea', leo: 'Leo' })[id] ?? '¿?',
	gone: new Set<string>(),
	words: [] as string[]
};

it('newest goes first, grouped by month without counting payments as spending', () => {
	const all = movementsOf([expense('nov', '2026-11-30'), expense('dic', '2026-12-02')], [payment('p', 'bea', 'ana')], context);
	expect(all.map((x) => x.id)).toEqual(['p', 'dic', 'nov']);
	const months = byMonth(all);
	expect([...months.keys()]).toEqual(['2026-12', '2026-11']);
	expect(spentIn(months.get('2026-12')!)).toBe(1000);
});

it('each payment is told from your side', () => {
	const titles = [payment('1', 'ana', 'bea'), payment('2', 'bea', 'ana'), payment('3', 'bea', 'leo')].map((p) => movementsOf([], [p], context)[0].title);
	expect(titles).toEqual(['Pagaste a Bea', 'Bea te pagó', 'Bea pagó a Leo']);
});

it('a long name gives way without splitting an emoji', () => {
	const nameOf = () => 'Maria Jo 👩🏽‍🍳🎉🎉🎉🎉';
	const [{ title }] = movementsOf([], [payment('1', 'ana', 'bea')], { ...context, nameOf });
	expect(title).toContain('…');
	expect(title.isWellFormed()).toBe(true);
});

it('the note only shows if it is what was being searched for', () => {
	const noted = [expense('1', '2026-12-01', { note: 'La del puerto' })];
	const noteWith = (words: string[]) => (movementsOf(noted, [], { ...context, words })[0] as { note?: string }).note;
	expect(noteWith([])).toBe('');
	expect(noteWith(['puerto'])).toBe('La del puerto');
});
