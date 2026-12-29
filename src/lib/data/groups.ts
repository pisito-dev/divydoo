import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group } from '../db';
import type { Look } from '../look';
import { emailKey } from '../people';
import { db, sharedTables, childTables, childOf, newRow } from './base';
import { isOwner, guestPermissions } from './access';
import { addContact, type Contact } from './people';

/**
 * Quien crea el grupo queda ligado a su nombre desde el principio. A los contactos se les
 * invita en la misma operación: o se crea todo, o nada.
 */
export async function createGroup(
	name: string,
	currency: string,
	myName: string,
	others: string[],
	contacts: Contact[] = [],
	look: Partial<Look> = {}
) {
	const me = db.cloud.currentUser.value;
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

/** También el del realm, que es el que sale en los emails de invitación. */
export const renameGroup = (group: Group, name: string) =>
	db.transaction('rw', db.groups, db.realms, async () => {
		await db.groups.update(group.id, { name });
		await db.realms.update(getTiedRealmId(group.id), { name });
	});

export const setGroupLook = (group: Group, { icon, color }: Look) => db.groups.update(group.id, { icon, color });

/** Solo en un grupo vacío: lo apuntado está en la de antes. Devuelve si se ha podido. */
export const setCurrency = (groupId: string, currency: string) =>
	db.transaction('rw', db.groups, db.expenses, db.payments, async () => {
		if ((await db.expenses.where({ groupId }).count()) || (await db.payments.where({ groupId }).count())) return false;
		await db.groups.update(groupId, { currency });
		return true;
	});

export const setArchived = (groupId: string, archived: boolean) =>
	db.groups.update(groupId, { archivedAt: archived ? Date.now() : 0 });

/**
 * Borra el grupo para todos, sin vuelta atrás. Al borrar el realm, el servidor quita
 * también a sus miembros e invitaciones.
 */
export const deleteGroup = (groupId: string) =>
	db.transaction('rw', sharedTables(), async () => {
		for (const table of childTables()) await table.where({ groupId }).delete();
		await db.groups.delete(groupId);
		await db.realms.delete(getTiedRealmId(groupId));
	});

/**
 * Pone al día datos de antes de la primera versión publicada: borra lo que solo estaba
 * marcado como borrado y da a los invitados los permisos actuales. Se puede quitar cuando
 * todos los móviles hayan abierto la app una vez.
 */
export async function upgradeOldData() {
	const flagged = (row: object) => Boolean((row as { deletedAt?: number }).deletedAt);
	await db.expenses.filter(flagged).delete();
	await db.payments.filter(flagged).delete();
	const mine = new Set(
		(await db.groups.toArray())
			.filter((group) => group.realmId && isOwner(group, db.cloud.currentUserId))
			.map((group) => group.realmId)
	);
	await db.members
		.filter((m) => Boolean(m.invite) && !m.permissions?.manage?.includes('categories') && mine.has(m.realmId))
		.modify({ permissions: guestPermissions });
}
