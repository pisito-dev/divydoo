/** Who's still in each group. Anyone leaving on their own only deletes their access, and this is where it shows. */
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { Group, Person } from '../db';
import { emailKey, hasLeft } from '../people/people';
import { stored } from '../device/stored';
import { db, currentUser } from './base';

/** Whether it's no longer only in your private space. */
export const isShared = (group: Pick<Group, 'id' | 'realmId'>) => group.realmId === getTiedRealmId(group.id);

/** A shared group's members. Empty if it's only yours. */
export const membersOf = async (group: Group) =>
	isShared(group) ? db.members.where({ realmId: group.realmId }).toArray() : [];
export type Member = Awaited<ReturnType<typeof membersOf>>[number];

/** That person's rows in a group, to change or delete them. */
export const memberRows = (groupId: string, email?: string) =>
	db.members.where({ realmId: getTiedRealmId(groupId) }).filter((member) => emailKey(member.email) === emailKey(email));

export const isMine = (member: Member) => {
	const { userId, email } = currentUser.value;
	return member.userId === userId || (Boolean(email) && emailKey(member.email) === emailKey(email));
};

/** Has joined, and isn't just invited. */
export const isInside = (member: Member) => !member.invite || Boolean(member.accepted);

/** Shows those who left on their own as removed. */
export function withLeavers(people: Person[], members: Member[]): Person[] {
	const emails = members.map((m) => emailKey(m.email));
	return people.map((p) => (!p.leftAt && hasLeft(p, emails) ? { ...p, email: '', leftAt: 1 } : p));
}

/** The same, but saved: before inviting someone again, their email has to be freed. */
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
 * Groups you've left that are still here until the server confirms it. Once gone they're forgotten, so that they
 * show if you're invited again.
 */
const LEFT = 'left-groups';
export const leftGroups = () => stored.list(LEFT);
export const setLeftGroups = (ids: string[]) => stored.setList(LEFT, ids);
export const leaving = (group: Group, members: Member[]) => leftGroups().includes(group.id) && !members.some(isMine);
