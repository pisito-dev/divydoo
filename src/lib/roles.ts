import { isNamedAdmin, type Member } from './data';
import type { Person } from './db';
import { emailKey } from './people';

/** En qué punto está cada persona del grupo, según los miembros que conoce el servidor. */
export function roleOf(person: Person, members: Member[] = []) {
	const member = person.email ? members.find((m) => emailKey(m.email) === emailKey(person.email)) : undefined;
	return {
		member,
		/** Sin noticias del servidor se da por dentro: aún se está cargando. */
		entered: Boolean(person.email) && !member?.rejected && !(member?.invite && !member.accepted),
		rejected: Boolean(member?.rejected),
		/** La ha nombrado quien creó el grupo. */
		admin: isNamedAdmin(member ?? {}),
		/** Quien creó el grupo. */
		creator: member?.permissions?.manage === '*'
	};
}
