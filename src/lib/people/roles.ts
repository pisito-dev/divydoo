import { isNamedAdmin, type Member } from '../data';
import type { Person } from '../db';
import { emailKey } from './people';

/** Where each person in the group stands, according to the members the server knows. */
export function roleOf(person: Person, members: Member[] = []) {
	const member = person.email ? members.find((m) => emailKey(m.email) === emailKey(person.email)) : undefined;
	return {
		member,
		/** With no news from the server they're taken as joined: it's still loading. */
		entered: Boolean(person.email) && !member?.rejected && !(member?.invite && !member.accepted),
		rejected: Boolean(member?.rejected),
		/** Named by whoever created the group. */
		admin: isNamedAdmin(member ?? {}),
		/** Whoever created the group. */
		creator: member?.permissions?.manage === '*'
	};
}
