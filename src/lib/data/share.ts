/** A group's realm, which is what makes it shared, and its invitation link. */
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group } from '../db';
import { getLocale } from '../paraglide/runtime.js';
import { isOwner } from './access';
import { db, sharedTables, childTables } from './base';

/** Moves the group from your private space to a shared realm, if it isn't there already. */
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
 * Leaves in the realm the language of whoever invites, which is the email's. They're two marks and not a text
 * because Dexie's templates can only check whether something is there or not. With neither, English.
 */
export async function shareLanguage(group: Group) {
	const realmId = getTiedRealmId(group.id);
	const { userId } = db.cloud.currentUser.value;
	const mine = await db.members.where({ realmId }).filter((member) => member.userId === userId).first();
	// Without permission, the server would reject the whole invitation: better in another language than lost.
	const update = mine?.permissions?.update;
	const allowed = typeof update === 'object' ? update.realms : undefined;
	if (!isOwner(group, userId) && !(Array.isArray(allowed) && allowed.includes('spanish'))) return;
	const marks = { spanish: getLocale() === 'es', catalan: getLocale() === 'ca' };
	await db.realms.update(realmId, marks as object);
}

/** The invitation link's code. Created the first time it's shared. */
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

/** Whoever has already joined stays. */
export const cancelInviteCode = (groupId: string) => db.groups.update(groupId, { inviteCode: '' });
