/** The database and what the other files in this folder share. */
import type { EntityTable } from 'dexie';
import { DivydooDB, type Group } from '../db';

const databaseUrl: string | undefined = import.meta.env.VITE_DEXIE_CLOUD_URL || undefined;
export const syncEnabled = Boolean(databaseUrl);
export const db = new DivydooDB(databaseUrl);
/** Who is signed in. Without signing in there's also one, without an email. */
export const currentUser = db.cloud.currentUser;

/** What's inside a group. */
export const childTables = (): EntityTable<{ id: string; groupId: string; realmId?: string }, 'id'>[] => [
	db.people,
	db.expenses,
	db.payments,
	db.categories
];
/** Everything touched when sharing a group. */
export const sharedTables = () => [db.groups, ...childTables(), db.realms, db.members];

export const newRow = () => ({ id: crypto.randomUUID() as string, createdAt: Date.now() });
/** What everything in a group carries. With its same realm, so that everyone sees it. */
export const childOf = (group: Group) => ({ ...newRow(), groupId: group.id, ...(group.realmId ? { realmId: group.realmId } : {}) });
