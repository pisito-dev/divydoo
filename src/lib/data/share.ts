/** El realm de un grupo, que es lo que lo hace compartido, y su enlace de invitación. */
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group } from '../db';
import { getLocale } from '../paraglide/runtime.js';
import { isOwner } from './access';
import { db, sharedTables, childTables } from './base';

/** Mueve el grupo de tu espacio privado a un realm compartido, si no lo está ya. */
export async function share(group: Group) {
	const groupId = group.id;
	const realmId = getTiedRealmId(groupId);
	const me = db.cloud.currentUser.value;
	const current = await db.groups.get(groupId);
	if (current?.realmId === realmId) return;
	await db.realms.put({ realmId, name: group.name, represents: 'a group of expenses' });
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

/**
 * Deja en el realm el idioma de quien invita, que es el del correo. Son dos marcas y no un texto
 * porque las plantillas de Dexie solo saben mirar si algo está o no. Sin ninguna, inglés.
 */
export async function shareLanguage(group: Group) {
	const realmId = getTiedRealmId(group.id);
	const { userId } = db.cloud.currentUser.value;
	const mine = await db.members.where({ realmId }).filter((member) => member.userId === userId).first();
	// Sin permiso, el servidor rechazaría la invitación entera: mejor en otro idioma que perdida.
	const update = mine?.permissions?.update;
	const allowed = typeof update === 'object' ? update.realms : undefined;
	if (!isOwner(group, userId) && !(Array.isArray(allowed) && allowed.includes('spanish'))) return;
	const marks = { spanish: getLocale() === 'es', catalan: getLocale() === 'ca' };
	await db.realms.update(realmId, marks as object);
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
