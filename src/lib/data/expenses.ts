import type { Expense, Group } from '../db';
import { sameSplit } from '../recurring/repeat.js';
import { same } from '../common/same.js';
import { db, childOf } from './base';

export type ExpenseInput = Pick<
	Expense,
	'title' | 'category' | 'note' | 'paidBy' | 'splits' | 'splitMode' | 'shares' | 'date' | 'series' | 'repeat' | 'forNext' | 'original'
>;

export const addExpense = (group: Group, id: string, input: ExpenseInput) =>
	db.expenses.add({ ...input, ...childOf(group), id, currency: group.currency });

/**
 * Saves only what has changed compared to `before`, which is how it was when opened: if someone else has touched
 * something different in the meantime, both changes stay. The amount and its split always go together.
 */
export function updateExpense(id: string, input: ExpenseInput, before: Expense) {
	const { splits, splitMode, shares, original, ...rest } = input;
	const fields = Object.entries(rest) as [keyof typeof rest, unknown][];
	const changes: Partial<ExpenseInput> = Object.fromEntries(fields.filter(([key, value]) => !same(value || '', before[key] || '')));
	const sameAmount = sameSplit(input, before) && same(original ?? null, before.original ?? null);
	if (!sameAmount) Object.assign(changes, { splits, splitMode, shares, ...('original' in input ? { original } : {}) });
	return db.expenses.update(id, changes);
}

export const deleteExpense = (id: string) => db.expenses.delete(id);
