/** Reading what's recorded in a group, its expenses and its payments. */
import type { Expense, Group, Payment } from '../db';
import { db } from './base';

const isDay = (date: unknown) => typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date);
/**
 * Anyone in the group can save anything if they don't use the app. A row that makes no sense doesn't count:
 * otherwise not even the home screen would open for everyone else.
 */
const isExpense = ({ paidBy, splits, date }: Partial<Expense>) =>
	typeof paidBy === 'string' && Boolean(splits) && typeof splits === 'object' && Object.values(splits).every(Number.isSafeInteger) && isDay(date);
const isPayment = ({ from, to, amount, date }: Partial<Payment>) =>
	typeof from === 'string' && typeof to === 'string' && Number.isSafeInteger(amount) && isDay(date);

interface History {
	expenses: Expense[];
	payments: Payment[];
}
/** The ones that make sense, from one group or from all. */
export const readable = ({ expenses, payments }: History): History => ({ expenses: expenses.filter(isExpense), payments: payments.filter(isPayment) });

export const historyOf = async (groupId: string) =>
	readable({ expenses: await db.expenses.where({ groupId }).toArray(), payments: await db.payments.where({ groupId }).toArray() });

/**
 * The currency they're recorded in. It's the group's, unless someone changed it while another person was adding
 * something offline: what's recorded wins, or else €10 would turn into $10.
 */
export function withCurrency(group: Group, { expenses, payments }: History): Group {
	const [first, ...others] = new Set([...expenses, ...payments].map((entry) => entry.currency));
	return first && !others.length && /^[A-Z]{3}$/.test(first) && first !== group.currency ? { ...group, currency: first } : group;
}
