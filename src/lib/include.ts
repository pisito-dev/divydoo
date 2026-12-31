import { splitByShares, splitEvenly, totalOf } from './balances';
import type { Expense } from './db';
import { nextOf, type Money, type Repeat } from './repeat.js';

export type Repeating = Expense & { repeat: Repeat };
export const isRepeating = (expense: Expense): expense is Repeating => Boolean(expense.repeat);

/** Los que se repiten y donde esa persona no está. */
export const repeatsWithout = (personId: string, expenses: Expense[]) =>
	expenses.filter(isRepeating).filter((e) => !nextOf(e).splits[personId]);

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

/** Un reparto nuevo, con quienes solo estaban en los siguientes (`then`). Undefined si no hay nadie así. */
export function keepIncluded(money: Money, before: Money, then?: Partial<Money>): Money | undefined {
	const only = Object.keys(then?.splits ?? {}).filter((id) => then?.splits?.[id] && !before.splits[id] && !money.splits[id]);
	let next: Money | undefined;
	for (const id of only) next = withPerson({ ...(next ?? money), id: '' } as Expense, id) ?? next;
	return next;
}
