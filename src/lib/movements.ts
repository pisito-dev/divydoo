import { totalOf } from './balances';
import type { Catalog } from './category';
import type { Expense, Payment, Person } from './db';
import { m } from './paraglide/messages.js';
import { originalOf } from './rates';
import { stoppedBy } from './repeat.js';
import { highlight } from './search';

interface Context {
	me?: Person;
	catalog: Catalog;
	nameOf: (id: string) => string;
	/** Quienes ya no están en el grupo. */
	gone: Set<string>;
	/** Lo que se busca. */
	words: string[];
}

/** Lo que enseña la fila de un gasto. */
const expenseRow = (e: Expense, { me, catalog, nameOf, gone, words }: Context) => ({
	kind: 'expenses' as const,
	id: e.id,
	date: e.date,
	createdAt: e.createdAt,
	category: catalog.of(e),
	title: e.title || m.expense_untitled(),
	// Se lee dentro del gasto. Aquí, solo si explica por qué ha salido al buscar.
	note: e.note && highlight(e.note, words).some((part) => part.hit) ? e.note : '',
	repeats: Boolean(e.repeat),
	stopped: e.repeat ? stoppedBy(e, (id) => !gone.has(id)) : undefined,
	detail: e.paidBy === me?.id ? m.paid_by_you() : m.paid_by({ name: nameOf(e.paidBy) }),
	amount: totalOf(e.splits),
	original: originalOf(e, totalOf(e.splits)),
	share: me ? (e.splits[me.id] ?? 0) : undefined
});

function paymentTitle({ from, to }: Payment, { me, nameOf }: Context) {
	if (from === me?.id) return m.payment_you_paid({ name: nameOf(to) });
	if (to === me?.id) return m.payment_paid_you({ name: nameOf(from) });
	return m.payment_paid({ from: nameOf(from), to: nameOf(to) });
}

/** Lo que enseña la fila de un pago. */
const paymentRow = (p: Payment, context: Context) => ({
	kind: 'payments' as const,
	id: p.id,
	date: p.date,
	createdAt: p.createdAt,
	title: paymentTitle(p, context),
	detail: m.payment(),
	amount: p.amount
});

export type Movement = ReturnType<typeof expenseRow> | ReturnType<typeof paymentRow>;

/** Gastos y pagos juntos, de lo más nuevo a lo más viejo. */
export const movementsOf = (expenses: Expense[], payments: Payment[], context: Context): Movement[] =>
	[...expenses.map((e) => expenseRow(e, context)), ...payments.map((p) => paymentRow(p, context))].sort(
		(a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
	);

/** Por mes («2026-12»), en el orden en que vienen. Sin Map.groupBy: en iPhones algo antiguos no existe. */
export function byMonth(movements: Movement[]) {
	const months = new Map<string, Movement[]>();
	for (const movement of movements) {
		const month = movement.date.slice(0, 7);
		const entries = months.get(month);
		if (entries) entries.push(movement);
		else months.set(month, [movement]);
	}
	return months;
}

/** Lo gastado. Los pagos no son gastos. */
export const spentIn = (movements: Movement[]) =>
	movements.reduce((sum, movement) => sum + (movement.kind === 'expenses' ? movement.amount : 0), 0);
