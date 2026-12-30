/** Quién sigue en cada grupo. Quien sale por su cuenta solo borra su acceso, y aquí se nota. */
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group, Person } from '../db';
import { emailKey, hasLeft } from '../people';
import { db } from './base';

/** Los miembros de un grupo compartido. Vacío si solo es tuyo. */
export const membersOf = async (group: Group) =>
	group.realmId === getTiedRealmId(group.id) ? db.members.where({ realmId: group.realmId }).toArray() : [];
export type Member = Awaited<ReturnType<typeof membersOf>>[number];

export const isMine = (member: Member) => {
	const { userId, email } = db.cloud.currentUser.value;
	return member.userId === userId || (Boolean(email) && emailKey(member.email) === emailKey(email));
};

/** Ha entrado, y no solo está invitado. */
export const isInside = (member: Member) => !member.invite || Boolean(member.accepted);

/** Enseña como eliminados a los que han salido por su cuenta. */
export function withLeavers(people: Person[], members: Member[]): Person[] {
	const emails = members.map((m) => emailKey(m.email));
	return people.map((p) => (!p.leftAt && hasLeft(p, emails) ? { ...p, email: '', leftAt: 1 } : p));
}

/** Lo mismo, pero guardado: antes de volver a invitar a alguien hay que liberar su email. */
export async function saveLeavers(groupId: string) {
	const group = await db.groups.get(groupId);
	const emails = group ? (await membersOf(group)).map((m) => emailKey(m.email)) : [];
	await db.people
		.where({ groupId })
		.filter((p) => hasLeft(p, emails))
		.modify((p) => {
			p.leftAt ||= Date.now();
			p.email = '';
		});
}

/**
 * Grupos de los que has salido y que siguen aquí hasta que el servidor lo confirme. Cuando
 * desaparecen se olvidan, para que se vean si te vuelven a invitar.
 */
const LEFT = 'left-groups';
export const leftGroups = (): string[] => {
	try {
		return JSON.parse(localStorage.getItem(LEFT) ?? '[]');
	} catch {
		return [];
	}
};
export function setLeftGroups(ids: string[]) {
	try {
		localStorage.setItem(LEFT, JSON.stringify(ids));
	} catch {
		// Sin esto, el grupo se sigue viendo hasta que el servidor lo confirme.
	}
}
export const leaving = (group: Group, members: Member[]) => leftGroups().includes(group.id) && !members.some(isMine);
