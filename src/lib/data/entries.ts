/** Leer lo apuntado en un grupo, sus gastos y sus pagos. */
import type { Expense, Group, Payment } from '../db';
import { db } from './base';

const isDay = (date: unknown) => typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date);
/**
 * Cualquiera del grupo puede guardar lo que sea si no usa la app. Una fila que no se entiende no cuenta:
 * si no, a los demás no se les abriría ni la portada.
 */
const isExpense = ({ paidBy, splits, date }: Partial<Expense>) =>
	typeof paidBy === 'string' && Boolean(splits) && typeof splits === 'object' && Object.values(splits).every(Number.isSafeInteger) && isDay(date);
const isPayment = ({ from, to, amount, date }: Partial<Payment>) =>
	typeof from === 'string' && typeof to === 'string' && Number.isSafeInteger(amount) && isDay(date);

interface History {
	expenses: Expense[];
	payments: Payment[];
}
/** Los que se entienden, de un grupo o de todos. */
export const readable = ({ expenses, payments }: History): History => ({ expenses: expenses.filter(isExpense), payments: payments.filter(isPayment) });

export const historyOf = async (groupId: string) =>
	readable({ expenses: await db.expenses.where({ groupId }).toArray(), payments: await db.payments.where({ groupId }).toArray() });

/**
 * La moneda en la que están apuntados. Es la del grupo, salvo que alguien la cambiara mientras otra persona
 * apuntaba algo sin conexión: manda lo apuntado, que si no 10 € pasarían a ser 10 $.
 */
export function withCurrency(group: Group, { expenses, payments }: History): Group {
	const [first, ...others] = new Set([...expenses, ...payments].map((entry) => entry.currency));
	return first && !others.length && /^[A-Z]{3}$/.test(first) && first !== group.currency ? { ...group, currency: first } : group;
}
