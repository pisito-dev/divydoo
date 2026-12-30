/** La base de datos y lo que comparten los demás archivos de esta carpeta. */
import type { EntityTable } from 'dexie';
import { DivydooDB, type Expense, type Group, type Payment } from '../db';

const databaseUrl: string | undefined = import.meta.env.VITE_DEXIE_CLOUD_URL || undefined;
export const syncEnabled = Boolean(databaseUrl);
export const db = new DivydooDB(databaseUrl);

/** Lo que hay dentro de un grupo. */
export const childTables = (): EntityTable<{ id: string; groupId: string; realmId?: string }, 'id'>[] => [
	db.people,
	db.expenses,
	db.payments,
	db.categories
];
/** Todo lo que se toca al compartir un grupo. */
export const sharedTables = () => [db.groups, ...childTables(), db.realms, db.members];

export const newRow = () => ({ id: crypto.randomUUID() as string, createdAt: Date.now() });
/** Lo que lleva todo lo de un grupo. Con su mismo realm, para que lo vean todos. */
export const childOf = (group: Group) => ({ ...newRow(), groupId: group.id, ...(group.realmId ? { realmId: group.realmId } : {}) });

const isDay = (date: unknown) => typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date);
/**
 * Cualquiera del grupo puede guardar lo que sea si no usa la app. Una fila que no se entiende no cuenta:
 * si no, a los demás no se les abriría ni la portada.
 */
export const isExpense = ({ paidBy, splits, date }: Partial<Expense>) =>
	typeof paidBy === 'string' && Boolean(splits) && typeof splits === 'object' && Object.values(splits).every(Number.isSafeInteger) && isDay(date);
export const isPayment = ({ from, to, amount, date }: Partial<Payment>) =>
	typeof from === 'string' && typeof to === 'string' && Number.isSafeInteger(amount) && isDay(date);

/**
 * La moneda en la que están apuntados. Es la del grupo, salvo que alguien la cambiara mientras otra persona
 * apuntaba algo sin conexión: manda lo apuntado, que si no 10 € pasarían a ser 10 $.
 */
export function withCurrency(group: Group, entries: (Expense | Payment)[]): Group {
	const [first, ...others] = new Set(entries.map((entry) => entry.currency));
	return first && !others.length && /^[A-Z]{3}$/.test(first) && first !== group.currency ? { ...group, currency: first } : group;
}

export const historyOf = async (groupId: string) => ({
	expenses: (await db.expenses.where({ groupId }).toArray()).filter(isExpense),
	payments: (await db.payments.where({ groupId }).toArray()).filter(isPayment)
});
