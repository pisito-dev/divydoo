/** Las personas de un grupo y sus invitaciones. */
import { Refusal } from '../errors.ts';
import { track } from '../events.ts';
import { m } from '../paraglide/messages.js';
import { locale } from '../locale.svelte';
import { liveQuery } from 'dexie';
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group, Person } from '../db';
import { computeBalances } from '../balances';
import { emailKey, hasHistory, sameName } from '../people';
import { db, sharedTables, childOf } from './base';
import { historyOf } from './entries';
import { isInside, isMine, saveLeavers, leftGroups, setLeftGroups } from './members';
import { isOwner, guestPermissions, adminPermissions } from './access';
import { share, shareLanguage, cancelInviteCode } from './share';

export interface Contact {
	name: string;
	email: string;
}

/** Personas con email de cualquiera de tus grupos, una vez cada una y con su nombre más reciente. */
export const watchContacts = () =>
	liveQuery(async () => {
		const people = await db.people.filter((p) => Boolean(p.email)).toArray();
		people.sort((a, b) => a.createdAt - b.createdAt);
		const byEmail = new Map(people.map((p) => [emailKey(p.email), p.name]));
		return [...byEmail]
			.map(([email, name]): Contact => ({ email, name }))
			.sort((a, b) => a.name.localeCompare(b.name, locale()));
	});

/** Una persona eres tú si está ligada al email con el que has entrado. */
export const isMe = (person: Person, email?: string) =>
	Boolean(email) && emailKey(person.email) === emailKey(email);

/** Si es alguien a quien se quitó sin nada apuntado, que ya no se ve, vuelve a ser esa persona. */
export const addPerson = (group: Group, name: string) =>
	db.transaction('rw', db.people, async () => {
		const gone = await db.people.where({ groupId: group.id }).filter((p) => Boolean(p.leftAt) && !p.email && sameName(p.name, name)).first();
		if (!gone) return db.people.add({ ...childOf(group), name, email: '' });
		await db.people.update(gone.id, { name, leftAt: 0 });
		return gone.id;
	});

export const renamePerson = (personId: string, name: string) => db.people.update(personId, { name });

/** Añade a alguien conocido y lo invita. Si su nombre ya estaba en la lista sin email, usa ese. Devuelve su id. */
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

/** Da acceso a una persona de la lista. Cuando entre con ese email, la app ya sabrá quién es. */
export async function invite(group: Group, person: Person, address: string) {
	const email = emailKey(address);
	const realmId = getTiedRealmId(group.id);
	const groupId = group.id;
	const me = db.cloud.currentUser.value;
	let sent = false;
	await db.transaction(
		'rw',
		sharedTables(),
		async () => {
			const taken = await db.people.where({ groupId }).filter((p) => emailKey(p.email) === email).first();
			if (taken && taken.id !== person.id) throw new Refusal(m.reason_email_taken({ name: taken.name }));
			await db.people.update(person.id, { email });
			if (email === emailKey(me.email)) return; // eres tú: ya tienes acceso

			await share(group);
			await shareLanguage(group);
			const existing = db.members.where({ realmId }).filter((member) => emailKey(member.email) === email);
			if ((await existing.toArray()).some(isInside)) return;
			await existing.delete(); // una invitación nueva sustituye a la anterior, y sale otro correo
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

/** Varias invitaciones a la vez: o salen todas, o ninguna. */
export const inviteAll = (group: Group, invitations: { person: Person; email: string }[]) =>
	db.transaction('rw', sharedTables(), async () => {
		for (const { person, email } of invitations) await invite(group, person, email);
	});

/** Nombra o quita un admin, entre quienes ya tienen invitación o están dentro. */
export const setAdmin = (group: Group, person: Person, admin: boolean) =>
	db.members
		.where({ realmId: getTiedRealmId(group.id) })
		.filter((member) => emailKey(member.email) === emailKey(person.email))
		.modify({ permissions: admin ? adminPermissions : guestPermissions });

/**
 * Quita el acceso, pero la persona sigue en la lista con sus gastos. Anula también el enlace
 * de invitación: si no, podría volver a entrar con él.
 */
export const revoke = (group: Group, person: Person) =>
	db.transaction('rw', db.groups, db.people, db.members, async () => {
		if ((await db.groups.get(group.id))?.inviteCode) await cancelInviteCode(group.id);
		const email = emailKey(person.email);
		await db.members
			.where({ realmId: getTiedRealmId(group.id) })
			.filter((member) => emailKey(member.email) === email)
			.delete();
		await db.people.update(person.id, { email: '' });
	});

/**
 * Saca a alguien del grupo. Si tiene gastos o pagos, se conserva su nombre para que las
 * cuentas cuadren, y se le puede recuperar. En un grupo compartido se conserva siempre, aunque no se
 * vea: alguien sin conexión puede haberle apuntado algo que aún no ha llegado.
 */
export const removePerson = (group: Group, person: Person) =>
	db.transaction('rw', sharedTables(), async () => {
		const { expenses, payments } = await historyOf(group.id);
		if (computeBalances([person.id], expenses, payments).get(person.id)) throw new Refusal(m.reason_pending());
		if (person.email) await revoke(group, person);
		const shared = (await db.groups.get(group.id))?.realmId === getTiedRealmId(group.id);
		if (shared || hasHistory(person.id, expenses, payments)) await db.people.update(person.id, { leftAt: Date.now() });
		else await db.people.delete(person.id);
	});

export const restorePerson = (personId: string) =>
	db.transaction('rw', sharedTables(), async () => {
		const person = await db.people.get(personId);
		if (person) await saveLeavers(person.groupId);
		await db.people.update(personId, { leftAt: 0 });
	});

/**
 * Salir por tu cuenta: borras tu acceso y el servidor quita el grupo de tus dispositivos.
 * Quien creó el grupo no puede, porque nadie podría eliminarlo ni nombrar admins. Con cuentas
 * pendientes solo se puede si está archivado, porque ahí ya no hay forma de saldarlas.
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
