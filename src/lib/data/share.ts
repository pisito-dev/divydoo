/** El realm de un grupo, que es lo que lo hace compartido, y su enlace de invitación. */
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group } from '../db';
import { emailKey } from '../people';
import { db, sharedTables, childTables } from './base';

/** Mueve el grupo de tu espacio privado a un realm compartido, si no lo está ya. */
export async function share(group: Group) {
	const groupId = group.id;
	const realmId = getTiedRealmId(groupId);
	const me = db.cloud.currentUser.value;
	const current = await db.groups.get(groupId);
	if (current?.realmId === realmId) return;
	const people = await db.people.where({ groupId }).toArray();
	// `creator` sale en el email de invitación: Dexie solo sabe el email de quien invita, no su nombre.
	const creator = people.find((p) => emailKey(p.email) === emailKey(me.email))?.name ?? '';
	const realm = { realmId, name: group.name, represents: 'un grupo de gastos', creator };
	await db.realms.put(realm);
	await db.members.add({
		realmId,
		userId: me.userId,
		email: me.email,
		name: me.name,
		permissions: { manage: '*' }
	});
	await db.groups.update(groupId, { realmId });
	for (const table of childTables()) await table.where({ groupId }).modify({ realmId });
}

/** El código del enlace de invitación. Se crea la primera vez que se comparte. */
export const createInviteCode = (group: Group) =>
	db.transaction('rw', sharedTables(), async () => {
		await share(group);
		const existing = (await db.groups.get(group.id))?.inviteCode;
		if (existing) return existing;
		const bytes = crypto.getRandomValues(new Uint8Array(16));
		const code = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
		await db.groups.update(group.id, { inviteCode: code });
		return code;
	});

/** Quien ya ha entrado se queda. */
export const cancelInviteCode = (groupId: string) => db.groups.update(groupId, { inviteCode: '' });
