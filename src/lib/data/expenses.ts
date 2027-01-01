import type { Expense, Group } from '../db';
import { sameSplit } from '../repeat.js';
import { same } from '../same.js';
import { db, childOf } from './base';

export type ExpenseInput = Pick<
	Expense,
	'title' | 'category' | 'note' | 'paidBy' | 'splits' | 'splitMode' | 'shares' | 'date' | 'series' | 'repeat' | 'forNext' | 'original'
>;

export const addExpense = (group: Group, id: string, input: ExpenseInput) =>
	db.expenses.add({ ...input, ...childOf(group), id, currency: group.currency });

/**
 * Saves only what you have changed. `before` is how the expense was when you opened it.
 *
 * If you change the title while Mati changes the date, both changes stay. Saving everything would undo Mati's.
 */
export function updateExpense(id: string, input: ExpenseInput, before: Expense) {
	const { splits, splitMode, shares, original = null, ...details } = input;
	const changes: Partial<ExpenseInput> = changedFields(details, before);
	// Everything about the money goes together: your amount with Mati's split wouldn't add up.
	if (moneyChanged(input, before)) Object.assign(changes, { splits, splitMode, shares, original });
	return db.expenses.update(id, changes);
}

/** The fields that are different. An empty one is the same as one that isn't there. */
function changedFields<T extends object>(input: T, before: Partial<T>) {
	const changes: Partial<T> = {};
	for (const field of Object.keys(input) as (keyof T)[]) {
		if (!same(input[field] || '', before[field] || '')) changes[field] = input[field];
	}
	return changes;
}

const moneyChanged = (input: ExpenseInput, before: Expense) =>
	!sameSplit(input, before) || !same(input.original ?? null, before.original ?? null);

export const deleteExpense = (id: string) => db.expenses.delete(id);
