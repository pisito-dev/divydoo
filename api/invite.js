/**
 * Entrar en un grupo con su enlace. Corre en un servidor (Vercel) porque
 * Dexie Cloud solo deja dar acceso sin invitar por email con la clave de la base de datos.
 *
 * Esa clave lo puede todo, así que aquí no se devuelve nada que no haga falta, y solo se
 * escribe después de comprobar el código del enlace y la sesión de quien entra.
 *
 *   { groupId, code }            -> nombre del grupo y de sus personas
 *   { groupId, email }           -> lo mismo, si ese email está invitado: es lo que lleva el correo
 *   { groupId, code, personId }  -> da acceso a esa persona. Necesita la sesión de Dexie.
 */

import { createHash } from 'node:crypto';
import { answer, database, isInside, normalize, Refused, whoIs } from './_dexie.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** Lo mismo que `guestPermissions` en src/lib/data/access.ts. Hay un test que lo comprueba. */
export const permissions = { manage: ['expenses', 'payments', 'categories'] };

/** @param {string} a @param {string} b */
function sameCode(a, b) {
	if (a.length !== b.length) return false;
	let difference = 0;
	for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return difference === 0;
}

/** @param {Config} config @param {Request} request */
async function handle(config, request) {
	/** @type {any} */
	const { groupId, code, personId, email } = (await request.json().catch(() => undefined)) ?? {};
	// Con solo el email se puede mirar, nunca entrar: para eso hacen falta el código o la sesión.
	const guest = code === undefined && personId === undefined ? normalize(email) : '';
	if (![groupId, guest ? 'x' : code, personId ?? 'x'].every((v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)))
		throw new Refused(404, 'link');

	const db = database(config);
	const group = await db.get('groups', groupId);
	// La misma respuesta si no existe, si se ha anulado o si el código no es ese: no da pistas.
	const open = guest || (group?.inviteCode && sameCode(group.inviteCode, code));
	if (!group || !open || group.archivedAt) throw new Refused(404, 'link');
	const realmId = `rlm~${groupId}`;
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
	// Si ya estaba en la lista con ese email, es esa persona, elija lo que elija.
	const person = people.find((p) => normalize(p.email) === user.email) ?? people.find((p) => p.id === personId);
	if (!person) throw new Refused(404, 'person');
	const isMine = normalize(person.email) === user.email;
	if (!isMine && isTaken(person)) throw new Refused(409, 'taken');

	// Siempre la misma fila para la misma persona: así, dos peticiones a la vez no la meten dos veces.
	const id = mine.find((m) => !m.rejected)?.id ?? `mmb${createHash('sha256').update(`${groupId}:${user.userId}`).digest('hex').slice(0, 32)}`;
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
	// Las invitaciones por email que quedaran pendientes ya no hacen falta.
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
