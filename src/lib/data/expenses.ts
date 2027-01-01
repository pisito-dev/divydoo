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

const DETAILS = ['title', 'category', 'note', 'paidBy', 'date', 'series', 'repeat', 'forNext'] as const;
const MONEY = ['splits', 'splitMode', 'shares', 'original'] as const;

/**
 * Saves only what you have changed. `before` is how the expense was when you opened it.
 *
 * If you change the title while Mati changes the date, both changes stay. Saving everything would undo Mati's.
 */
export function updateExpense(id: string, input: ExpenseInput, before: Expense) {
	const changes: Partial<ExpenseInput> = { ...input };

	for (const field of DETAILS) {
		if (isSame(input[field], before[field])) delete changes[field];
	}
	// The money is saved all together or not at all: your amount with Mati's split wouldn't add up.
	if (isSameMoney(input, before)) {
		for (const field of MONEY) delete changes[field];
	}
	return db.expenses.update(id, changes);
}

/** An empty note is the same as no note. */
const isSame = (one: unknown, other: unknown) => same(one || '', other || '');

const isSameMoney = (input: ExpenseInput, before: Expense) => sameSplit(input, before) && isSame(input.original, before.original);

export const deleteExpense = (id: string) => db.expenses.delete(id);
