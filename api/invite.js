/**
 * Joining a group with its link. Runs on a server (Vercel) because Dexie Cloud only allows giving access without
 * an email invitation with the database key.
 *
 * That key can do everything, so nothing unnecessary is returned here, and it only writes after checking the
 * link's code and the session of whoever is joining.
 *
 *   { groupId, code }            -> the name of the group and of its people
 *   { groupId, email }           -> the same, if that email is invited: it's what the email carries
 *   { groupId, code, personId }  -> gives access to that person. Needs the Dexie session.
 */

import { database, isInside, normalize, realmOf } from './_dexie.js';
import { answer, digest, Refused, sameSecret, whoIs } from './_http.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** Same as `guestPermissions` in src/lib/data/access.ts. A test checks it. */
export const permissions = { manage: ['expenses', 'payments', 'categories'] };

/** @param {Config} config @param {Request} request */
async function handle(config, request) {
	/** @type {any} */
	const { groupId, code, personId, email } = (await request.json().catch(() => undefined)) ?? {};
	// The email alone allows looking, never joining: that takes the code or the session.
	const guest = code === undefined && personId === undefined ? normalize(email) : '';
	if (![groupId, guest ? 'x' : code, personId ?? 'x'].every((v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)))
		throw new Refused(404, 'link');

	const db = database(config);
	const group = await db.get('groups', groupId);
	// The same answer whether it doesn't exist, has been cancelled or the code is another one: no hints.
	const open = guest || (group?.inviteCode && sameSecret(group.inviteCode, code));
	if (!group || !open || group.archivedAt) throw new Refused(404, 'link');
	const realmId = realmOf(groupId);
	if (group.realmId !== realmId) throw new Refused(404, 'link');

	const [rows, members] = await Promise.all([db.list('people', realmId), db.list('members', realmId)]);
	if (guest && !members.some((m) => normalize(m.email) === guest)) throw new Refused(404, 'link');
	/** @param {Row} person */
	const memberOf = (person) => members.find((m) => normalize(m.email) === normalize(person.email));
	const people = rows
		.filter((p) => p.groupId === groupId && !p.leftAt && (!normalize(p.email) || memberOf(p)))
		.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
	/** @param {Row} person */
	const isTaken = (person) => {
		const member = normalize(person.email) ? memberOf(person) : undefined;
		return Boolean(member && isInside(member));
	};

	if (!personId) {
		const owner = members.find((m) => m.userId === group.owner);
		const inviter = people.find((p) => normalize(p.email) === normalize(owner?.email ?? group.owner));
		return {
			group: { name: group.name, icon: group.icon, color: group.color },
			inviter: inviter?.name ?? '',
			people: people.map((p) => ({ id: p.id, name: p.name, taken: isTaken(p) }))
		};
	}

	const user = await whoIs(config, request);
	const mine = members.filter((m) => m.userId === user.userId || normalize(m.email) === user.email);
	// If they were already in the list with that email, that's who they are, whatever they pick.
	const person = people.find((p) => normalize(p.email) === user.email) ?? people.find((p) => p.id === personId);
	if (!person) throw new Refused(404, 'person');
	const isMine = normalize(person.email) === user.email;
	if (!isMine && isTaken(person)) throw new Refused(409, 'taken');

	// Always the same row for the same person: that way two simultaneous requests don't add them twice.
	const id = mine.find((m) => !m.rejected)?.id ?? `mmb${digest(`${groupId}:${user.userId}`).toString('hex').slice(0, 32)}`;
	if (!mine.some(isInside)) {
		await db.put('members', {
			id,
			realmId,
			owner: group.owner,
			userId: user.userId,
			email: user.email,
			name: person.name,
			invite: false,
			accepted: { $t: 'Date', v: new Date().toISOString() },
			permissions
		});
	}
	// Any email invitations still pending are no longer needed.
	const replaced = [user.email, normalize(person.email)].filter(Boolean);
	const pending = members.filter((m) => m.id !== id && !isInside(m) && replaced.includes(normalize(m.email)));
	for (const member of pending) await db.remove('members', member.id);
	if (!isMine) await db.put('people', { ...person, email: user.email });
	return { joined: person.id };
}

/** @param {Request} request @param {Record<string, string | undefined>} env */
export const respond = (request, env) => answer('invite', handle, request, env);

/** @param {Request} request */
export const POST = (request) => respond(request, process.env);
