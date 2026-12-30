/** Quién sigue en cada grupo. Quien sale por su cuenta solo borra su acceso, y aquí se nota. */
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group, Person } from '../db';
import { emailKey, hasLeft } from '../people';
import { stored } from '../stored';
import { db } from './base';

/** Si ya no está solo en tu espacio privado. */
export const isShared = (group: Pick<Group, 'id' | 'realmId'>) => group.realmId === getTiedRealmId(group.id);

/** Los miembros de un grupo compartido. Vacío si solo es tuyo. */
export const membersOf = async (group: Group) =>
	isShared(group) ? db.members.where({ realmId: group.realmId }).toArray() : [];
export type Member = Awaited<ReturnType<typeof membersOf>>[number];

/** Las filas de esa persona en un grupo, para cambiarlas o borrarlas. */
export const memberRows = (groupId: string, email?: string) =>
	db.members.where({ realmId: getTiedRealmId(groupId) }).filter((member) => emailKey(member.email) === emailKey(email));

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
export const leftGroups = () => stored.list(LEFT);
export const setLeftGroups = (ids: string[]) => stored.setList(LEFT, ids);
export const leaving = (group: Group, members: Member[]) => leftGroups().includes(group.id) && !members.some(isMine);
