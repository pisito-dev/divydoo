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
 * Guarda solo lo que ha cambiado respecto a `before`, que es como estaba al abrirlo: si otra persona ha
 * tocado otra cosa mientras tanto, se queda lo de las dos. El importe y su reparto van siempre juntos.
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
 * Apunta los que faltan entre un gasto que se repite y hoy, y le pasa la repetición al último.
 * Los siguientes son cosa de api/repeat.js. Devuelve cómo deshacerlo y cuántos son.
 */
export const fillSeries = (id: string) =>
	db.transaction('rw', sharedTables(), async () => {
		const expense = await db.expenses.get(id);
		const { repeat, series, forNext = null } = expense ?? {};
		const nothing = { count: 0, undo: async () => {} };
		if (!expense || !repeat || !series) return nothing;
		// Igual que en el servidor: a quien ya no está no se le cobra, y sin quien pague no se apunta.
		const group = await db.groups.get(expense.groupId);
		const people = withLeavers(await db.people.where({ groupId: expense.groupId }).toArray(), group ? await membersOf(group) : []);
		const isIn = (id: string) => people.some((p) => p.id === id && !p.leftAt);
		if (stoppedBy(expense, isIn)) return nothing;
		const start = nextOf(expense);
		const left = Object.keys(start.splits).some((id) => start.splits[id] && !isIn(id));
		const among = left ? splitAmong(start, isIn) : undefined;
		const siblings = (await db.expenses.where({ groupId: expense.groupId }).toArray()).filter((e) => e.series === series);
		const taken = new Set(siblings.map((e) => e.date));
		// A uno que apuntó el servidor se le puede haber cambiado la fecha: su id sigue siendo de la de antes.
		const ids = new Set(siblings.map((e) => e.id));
		const idFor = (date: string) => (ids.has(repeatId(series, date)) ? crypto.randomUUID() : repeatId(series, date));
		const added: Expense[] = [];
		for (const date of missingDates(repeat, expense.date, today()).filter((d) => !taken.has(d))) {
			const last = added.at(-1) ?? start;
			added.push({ ...last, id: idFor(date), date, createdAt: Date.now() + added.length + 1, splits: splitsOfNext(last), ...(added.length ? {} : among), repeat: null });
		}
		if (added.length) {
			// Si aún no ha pasado la tarea del servidor, el siguiente es uno de los que se acaban de apuntar.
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

/** Mete a alguien en los siguientes de cada uno. Los ya apuntados no cambian. Devuelve cómo deshacerlo. */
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

/** El anterior de su serie, que es quien seguiría repitiéndose si este se elimina. */
export const previousInSeries = (expense: Expense, expenses: Expense[]) =>
	expenses
		.filter((e) => e.series && e.series === expense.series && e.id !== expense.id)
		.sort((a, b) => b.date.localeCompare(a.date))[0] as Expense | undefined;

/** Borra este, pero no los siguientes: la repetición pasa al anterior, con la misma fecha. */
export const deleteOnlyThis = (expense: Expense) =>
	db.transaction('rw', db.expenses, async () => {
		const saved = await db.expenses.get(expense.id);
		const previous = previousInSeries(expense, await db.expenses.where({ groupId: expense.groupId }).toArray());
		if (saved?.repeat && previous) {
			// Los siguientes iban a ser como este, no como el anterior.
			const { paidBy, splitMode, splits, shares } = nextOf(saved);
			const { then: _, ...repeat } = saved.repeat;
			const then = { paidBy, splitMode, splits, ...(shares ? { shares } : {}) };
			await db.expenses.update(previous.id, { repeat: sameMoney(then, previous) ? repeat : { ...repeat, then } });
		}
		await db.expenses.delete(expense.id);
	});
