import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group } from '../db';
import type { Look } from '../groups/look';
import { emailKey } from '../people/people';
import { db, sharedTables, childTables, childOf, newRow, currentUser } from './base';
import { addContact, type Contact } from './people';

export const getGroup = (id: string) => db.groups.get(id);

/**
 * Whoever creates the group is linked to their name from the start. Contacts are invited in the same operation:
 * either everything is created, or nothing.
 */
export async function createGroup(
	name: string,
	currency: string,
	myName: string,
	others: string[],
	contacts: Contact[] = [],
	look: Partial<Look> = {}
) {
	const me = currentUser.value;
	const group: Group = { ...newRow(), name, currency, ...look };
	await db.transaction('rw', sharedTables(), async () => {
		await db.groups.add(group);
		await db.people.bulkAdd(
			[myName, ...others].map((personName, i) => ({
				...childOf(group),
				createdAt: group.createdAt + i,
				name: personName,
				email: i === 0 && me.isLoggedIn ? emailKey(me.email) : ''
			}))
		);
		for (const contact of contacts) await addContact(group, contact);
	});
	return group.id;
}

/** The realm's too, which is the one shown in invitation emails. */
export const renameGroup = (group: Group, name: string) =>
	db.transaction('rw', db.groups, db.realms, async () => {
		await db.groups.update(group.id, { name });
		await db.realms.update(getTiedRealmId(group.id), { name });
	});

export const setGroupLook = (group: Group, { icon, color }: Look) => db.groups.update(group.id, { icon, color });

/** Only in an empty group: what's recorded is in the old one. Returns whether it could be done. */
export const setCurrency = (groupId: string, currency: string) =>
	db.transaction('rw', db.groups, db.expenses, db.payments, async () => {
		if ((await db.expenses.where({ groupId }).count()) || (await db.payments.where({ groupId }).count())) return false;
		await db.groups.update(groupId, { currency });
		return true;
	});

export const setArchived = (groupId: string, archived: boolean) =>
	db.groups.update(groupId, { archivedAt: archived ? Date.now() : 0 });

/**
 * Deletes the group for everyone, with no way back. When the realm is deleted, the server also removes its members
 * and invitations.
 */
export const deleteGroup = (groupId: string) =>
	db.transaction('rw', sharedTables(), async () => {
		for (const table of childTables()) await table.where({ groupId }).delete();
		await db.groups.delete(groupId);
		await db.realms.delete(getTiedRealmId(groupId));
	});
