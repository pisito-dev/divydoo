import { groupBy } from '../common/group-by';
import { totalOf } from '../money/balances';
import type { Catalog } from './category';
import type { Expense, Payment, Person } from '../db';
import { m } from '../paraglide/messages.js';
import { stoppedBy } from '../recurring/repeat.js';
import { highlight } from './search';

interface Context {
	me?: Person;
	catalog: Catalog;
	nameOf: (id: string) => string;
	/** Those no longer in the group. */
	gone: Set<string>;
	/** What's being searched for. */
	words: string[];
}

/** What an expense's row shows. */
const expenseRow = (e: Expense, { me, catalog, nameOf, gone, words }: Context) => ({
	kind: 'expenses' as const,
	id: e.id,
	date: e.date,
	createdAt: e.createdAt,
	category: catalog.of(e),
	title: e.title || m.expense_untitled(),
	// It's read inside the expense. Here, only if it explains why it came up in the search.
	note: e.note && highlight(e.note, words).some((part) => part.hit) ? e.note : '',
	repeats: Boolean(e.repeat),
	stopped: e.repeat ? stoppedBy(e, (id) => !gone.has(id)) : undefined,
	payer: e.paidBy === me?.id ? m.you() : nameOf(e.paidBy),
	detail: e.paidBy === me?.id ? m.paid_by_you() : m.paid_by({ name: nameOf(e.paidBy) }),
	amount: totalOf(e.splits),
	share: me ? (e.splits[me.id] ?? 0) : undefined
});

/** Both names have to fit in the title: cutting it at the end would leave out who gets paid. Without line breaks inside. */
function short(name: string) {
	const letters = [...name]; // an emoji counts as one: otherwise it could be split in half
	return (letters.length > 14 ? `${letters.slice(0, 12).join('').trim()}…` : name).replaceAll(' ', '\u00a0');
}

function paymentTitle({ from, to }: Payment, { me, nameOf }: Context) {
	if (from === me?.id) return m.payment_you_paid({ name: short(nameOf(to)) });
	if (to === me?.id) return m.payment_paid_you({ name: short(nameOf(from)) });
	return m.payment_paid({ from: short(nameOf(from)), to: short(nameOf(to)) });
}

/** What a payment's row shows. */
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

/** Expenses and payments together, newest first. */
export const movementsOf = (expenses: Expense[], payments: Payment[], context: Context): Movement[] =>
	[...expenses.map((e) => expenseRow(e, context)), ...payments.map((p) => paymentRow(p, context))].sort(
		(a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt
	);

/** By month ("2026-12"), in the order they come. */
export const byMonth = (movements: Movement[]) => groupBy(movements, ({ date }) => date.slice(0, 7));

/** What's been spent. Payments aren't expenses. */
export const spentIn = (movements: Movement[]) =>
	movements.reduce((sum, movement) => sum + (movement.kind === 'expenses' ? movement.amount : 0), 0);
