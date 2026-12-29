/** La base de datos y lo que comparten los demás archivos de esta carpeta. */
import type { EntityTable } from 'dexie';
import { DivydooDB, type Group } from '../db';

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

export const historyOf = async (groupId: string) => ({
	expenses: await db.expenses.where({ groupId }).toArray(),
	payments: await db.payments.where({ groupId }).toArray()
});
