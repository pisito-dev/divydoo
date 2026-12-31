import type { Expense, Group } from '../db';
import { today } from '../dates';
import { withPerson } from '../include';
import { firstDate, missingDates, nextOf, passOn, repeatId, sameMoney, sameSplit, splitAmong, splitsOfNext, stoppedBy } from '../repeat.js';
import { same } from '../same.js';
import { db, sharedTables, childOf } from './base';
import { membersOf, withLeavers } from './members';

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

/**
 * Adds the ones missing between a repeating expense and today, and hands the repetition to the last one. The
 * following ones are up to api/repeat.js. Returns how to undo it and how many there are.
 */
export const fillSeries = (id: string) =>
	db.transaction('rw', sharedTables(), async () => {
		const expense = await db.expenses.get(id);
		const { repeat, series, forNext = null } = expense ?? {};
		const nothing = { count: 0, undo: async () => {} };
		if (!expense || !repeat || !series) return nothing;
		// Same as on the server: anyone who's gone isn't charged, and without a payer nothing is added.
		const group = await db.groups.get(expense.groupId);
		const people = withLeavers(await db.people.where({ groupId: expense.groupId }).toArray(), group ? await membersOf(group) : []);
		const isIn = (id: string) => people.some((p) => p.id === id && !p.leftAt);
		if (stoppedBy(expense, isIn)) return nothing;
		const start = nextOf(expense);
		const left = Object.keys(start.splits).some((id) => start.splits[id] && !isIn(id));
		const among = left ? splitAmong(start, isIn) : undefined;
		const siblings = (await db.expenses.where({ groupId: expense.groupId }).toArray()).filter((e) => e.series === series);
		const taken = new Set(siblings.map((e) => e.date));
		// One added by the server may have had its date changed: its id still comes from the earlier one.
		const ids = new Set(siblings.map((e) => e.id));
		const idFor = (date: string) => (ids.has(repeatId(series, date)) ? crypto.randomUUID() : repeatId(series, date));
		const added: Expense[] = [];
		for (const date of missingDates(repeat, expense.date, today()).filter((d) => !taken.has(d))) {
			const last = added.at(-1) ?? start;
			added.push({ ...last, id: idFor(date), date, createdAt: Date.now() + added.length + 1, splits: splitsOfNext(last), ...(added.length ? {} : among), repeat: null });
		}
		if (added.length) {
			// If the server job hasn't run yet, the next one is among those just added.
			const last = added[added.length - 1];
			last.repeat = passOn(repeat, repeat.next > today() ? repeat.next : firstDate(repeat, last.date, today()));
			await db.expenses.bulkAdd(added);
			await db.expenses.update(id, { repeat: null, forNext: null });
		}
		const undo = () =>
			db.transaction('rw', db.expenses, async () => {
				await db.expenses.bulkDelete(added.map((e) => e.id));
				await db.expenses.update(id, { repeat, forNext });
			});
		return { count: added.length, undo };
	});

export const deleteExpense = (id: string) => db.expenses.delete(id);

/** Puts someone in each one's following expenses. The ones already added don't change. Returns how to undo it. */
export const includeInRepeats = (personId: string, expenseIds: string[]) =>
	db.transaction('rw', db.expenses, async () => {
		const before: [string, Expense['repeat']][] = [];
		for (const expense of await db.expenses.bulkGet(expenseIds)) {
			const then = expense?.repeat && withPerson(expense, personId);
			if (!expense?.repeat || !then) continue;
			before.push([expense.id, expense.repeat]);
			await db.expenses.update(expense.id, { repeat: { ...expense.repeat, then } });
		}
		return () =>
			db.transaction('rw', db.expenses, async () => {
				for (const [id, repeat] of before) await db.expenses.update(id, { repeat });
			});
	});

/** The previous one in its series, which would go on repeating if this one is deleted. */
export const previousInSeries = (expense: Expense, expenses: Expense[]) =>
	expenses
		.filter((e) => e.series && e.series === expense.series && e.id !== expense.id)
		.sort((a, b) => b.date.localeCompare(a.date))[0] as Expense | undefined;

/** Deletes this one, but not the following ones: the repetition goes to the previous one, with the same date. */
export const deleteOnlyThis = (expense: Expense) =>
	db.transaction('rw', db.expenses, async () => {
		const saved = await db.expenses.get(expense.id);
		const previous = previousInSeries(expense, await db.expenses.where({ groupId: expense.groupId }).toArray());
		if (saved?.repeat && previous) {
			// The following ones were going to be like this one, not like the previous one.
			const { paidBy, splitMode, splits, shares } = nextOf(saved);
			const { then: _, ...repeat } = saved.repeat;
			const then = { paidBy, splitMode, splits, ...(shares ? { shares } : {}) };
			await db.expenses.update(previous.id, { repeat: sameMoney(then, previous) ? repeat : { ...repeat, then } });
		}
		await db.expenses.delete(expense.id);
	});
