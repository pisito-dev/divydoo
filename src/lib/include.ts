import { splitByShares, splitEvenly, totalOf } from './balances';
import type { Expense } from './db';
import { nextOf, type Money, type Repeat } from './repeat.js';

export type Repeating = Expense & { repeat: Repeat };

/** Los que se repiten y donde esa persona no está. */
export const repeatsWithout = (personId: string, expenses: Expense[]) =>
	expenses.filter((e): e is Repeating => Boolean(e.repeat) && !nextOf(e).splits[personId]);

/** Cómo serían los siguientes con una persona más: el mismo total. Null si es exacto, que va a mano. */
export function withPerson(expense: Expense, personId: string): Money | null {
	const { paidBy, splitMode, splits, shares } = nextOf(expense);
	const total = totalOf(splits);
	const people = Object.keys(splits).filter((id) => splits[id]);
	if (splitMode === 'equal') return { paidBy, splitMode, splits: splitEvenly(total, [...people, personId], expense.id) };
	if (splitMode === 'exact') return null;
	const more = { ...shares, [personId]: 1 };
	return { paidBy, splitMode, shares: more, splits: splitByShares(total, more, expense.id) };
}
