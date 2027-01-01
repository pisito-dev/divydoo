/** A group's people and their invitations. */
import { Refusal } from '../common/errors';
import { track } from '../stats/events';
import { m } from '../paraglide/messages.js';
import { locale } from '../common/locale.svelte';
import { liveQuery } from 'dexie';
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group, Person } from '../db';
import { countInvite } from '../people/invite-quota';
import { computeBalances } from '../money/balances';
import { emailKey, hasHistory, sameName } from '../people/people';
import { db, sharedTables, childOf, currentUser } from './base';
import { historyOf } from './entries';
import { isInside, isMine, isShared, memberRows, saveLeavers, leftGroups, setLeftGroups } from './members';
import { isOwner, guestPermissions, adminPermissions } from './access';
import { share, shareLanguage, cancelInviteCode } from './share';

export interface Contact {
	name: string;
	email: string;
}

/** People with an email from any of your groups, once each and with their most recent name. */
export const watchContacts = () =>
	liveQuery(async () => {
		const people = await db.people.filter((p) => Boolean(p.email)).toArray();
		people.sort((a, b) => a.createdAt - b.createdAt);
		const byEmail = new Map(people.map((p) => [emailKey(p.email), p.name]));
		return [...byEmail]
			.map(([email, name]): Contact => ({ email, name }))
			.sort((a, b) => a.name.localeCompare(b.name, locale()));
	});

/** A person is you if they're linked to the email you signed in with. */
export const isMe = (person: Person, email?: string) =>
	Boolean(email) && emailKey(person.email) === emailKey(email);

/** If it's someone removed with nothing recorded, who no longer shows, they become that person again. */
export const addPerson = (group: Group, name: string) =>
	db.transaction('rw', db.people, async () => {
		const gone = await db.people
			.where({ groupId: group.id })
			.filter((p) => Boolean(p.leftAt) && !p.email && sameName(p.name, name))
			.first();
		if (!gone) return db.people.add({ ...childOf(group), name, email: '' });
		await db.people.update(gone.id, { name, leftAt: 0 });
		return gone.id;
	});

export const renamePerson = (personId: string, name: string) => db.people.update(personId, { name });

/** Adds someone you know and invites them. If their name was already in the list without an email, it uses that one. Returns their id. */
export const addContact = (group: Group, contact: Contact) =>
	db.transaction('rw', sharedTables(), async () => {
		await saveLeavers(group.id);
		const namesakes = await db.people.where({ groupId: group.id }).filter((p) => sameName(p.name, contact.name)).toArray();
		const free = namesakes.find((p) => !p.email);
		if (!free && namesakes.length) throw new Refusal(m.reason_same_name({ name: contact.name }));
		const id = free?.id ?? (await addPerson((await db.groups.get(group.id)) ?? group, contact.name));
		await restorePerson(id);
		await invite(group, (await db.people.get(id))!, contact.email);
		return id;
	});

/** Gives access to someone in the list. When they join with that email, the app will already know who they are. */
export async function invite(group: Group, person: Person, address: string) {
	const email = emailKey(address);
	const realmId = getTiedRealmId(group.id);
	const groupId = group.id;
	const me = currentUser.value;
	let sent = false;
	await db.transaction(
		'rw',
		sharedTables(),
		async () => {
			const taken = await db.people.where({ groupId }).filter((p) => emailKey(p.email) === email).first();
			if (taken && taken.id !== person.id) throw new Refusal(m.reason_email_taken({ name: taken.name }));
			await db.people.update(person.id, { email });
			if (email === emailKey(me.email)) return; // it's you: you already have access

			countInvite(groupId, email, person.name);
			await share(group);
			await shareLanguage(group);
			const existing = memberRows(groupId, email);
			if ((await existing.toArray()).some(isInside)) return;
			await existing.delete(); // a new invitation replaces the previous one, and another email goes out
			await db.members.add({
				realmId,
				email,
				name: person.name,
				invite: true,
				permissions: guestPermissions
			});
			sent = true;
		}
	);
	if (sent) track('invite-shared', { by: 'email' });
}

/** Several invitations at once: either they all go out, or none. */
export const inviteAll = (group: Group, invitations: { person: Person; email: string }[]) =>
	db.transaction('rw', sharedTables(), async () => {
		for (const { person, email } of invitations) await invite(group, person, email);
	});

/** Names or removes an admin, among those who have an invitation or are already in. */
export const setAdmin = (group: Group, person: Person, admin: boolean) =>
	memberRows(group.id, person.email).modify({ permissions: admin ? adminPermissions : guestPermissions });

/**
 * Takes away the access, but the person stays in the list with their expenses. It also cancels the invitation
 * link: otherwise they could get back in with it.
 */
export const revoke = (group: Group, person: Person) =>
	db.transaction('rw', db.groups, db.people, db.members, async () => {
		if ((await db.groups.get(group.id))?.inviteCode) await cancelInviteCode(group.id);
		await memberRows(group.id, person.email).delete();
		await db.people.update(person.id, { email: '' });
	});

/**
 * Takes someone out of the group. If they have expenses or payments, their name is kept so that the accounts add
 * up, and they can be brought back. In a shared group it's always kept, even if it doesn't show: someone offline
 * may have recorded something for them that hasn't arrived yet.
 */
export const removePerson = (group: Group, person: Person) =>
	db.transaction('rw', sharedTables(), async () => {
		const { expenses, payments } = await historyOf(group.id);
		if (computeBalances([person.id], expenses, payments).get(person.id)) throw new Refusal(m.reason_pending());
		if (person.email) await revoke(group, person);
		const current = (await db.groups.get(group.id)) ?? group;
		if (isShared(current) || hasHistory(person.id, expenses, payments)) await db.people.update(person.id, { leftAt: Date.now() });
		else await db.people.delete(person.id);
	});

export const restorePerson = (personId: string) =>
	db.transaction('rw', sharedTables(), async () => {
		const person = await db.people.get(personId);
		if (person) await saveLeavers(person.groupId);
		await db.people.update(personId, { leftAt: 0 });
	});

/**
 * Leaving on your own: you delete your access and the server removes the group from your devices. Whoever created
 * the group can't, because nobody could delete it or name admins. With debts pending it's only possible if it's
 * archived, because there's no way to settle them there.
 */
export const leaveGroup = (group: Group, me?: Person) =>
	db.transaction('rw', sharedTables(), async () => {
		if (isOwner(group, db.cloud.currentUserId)) throw new Refusal(m.reason_your_group());
		if (me && !(await db.groups.get(group.id))?.archivedAt) {
			const { expenses, payments } = await historyOf(group.id);
			if (computeBalances([me.id], expenses, payments).get(me.id)) throw new Refusal(m.reason_you_pending());
		}
		setLeftGroups([...new Set([...leftGroups(), group.id])]);
		await db.members.where({ realmId: getTiedRealmId(group.id) }).filter(isMine).delete();
	});

/** Who you are in that group. */
export const meIn = (groupId: string) => {
	const { email } = currentUser.value;
	return db.people.where({ groupId }).filter((person) => isMe(person, email)).first();
};
