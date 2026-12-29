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

import { configOf, database, reply } from './_dexie.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** Lo mismo que `guestPermissions` en src/lib/data/access.ts. Hay un test que lo comprueba. */
export const permissions = { manage: ['expenses', 'payments', 'categories'] };

class Refused extends Error {
	/** @param {number} status @param {string} reason */
	constructor(status, reason) {
		super(reason);
		this.status = status;
	}
}

/** @param {unknown} email */
const normalize = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

/** @param {string} a @param {string} b */
function sameCode(a, b) {
	if (a.length !== b.length) return false;
	let difference = 0;
	for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return difference === 0;
}

/**
 * Quién hace la petición, según Dexie Cloud. Nunca según lo que diga el navegador.
 * @param {Config} config @param {Request} request
 */
async function whoIs(config, request) {
	const authorization = request.headers.get('authorization') ?? '';
	if (!/^Bearer \S+$/.test(authorization)) throw new Refused(401, 'login');
	const response = await fetch(`${config.url}/token/validate`, {
		headers: { Authorization: authorization, Origin: request.headers.get('origin') ?? '' }
	});
	const { valid, claims } = response.ok ? await response.json() : { valid: false, claims: undefined };
	if (valid !== true || typeof claims?.sub !== 'string' || !claims.sub) throw new Refused(401, 'login');
	return { userId: claims.sub, email: normalize(claims.email ?? claims.sub), name: claims.name };
}

/** @param {Row} member */
const isInside = (member) => Boolean(member.userId || member.accepted);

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

	if (!mine.some(isInside)) {
		await db.put('members', {
			id: `mmb${crypto.randomUUID()}`,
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
	const pending = members.filter((m) => !isInside(m) && replaced.includes(normalize(m.email)));
	for (const member of pending) await db.remove('members', member.id);
	if (!isMine) await db.put('people', { ...person, email: user.email });
	return { joined: person.id };
}

/** @param {Request} request @param {Record<string, string | undefined>} env */
export async function respond(request, env) {
	const config = configOf(env);
	if (!config) return reply(503, { error: 'config' });
	try {
		return reply(200, await handle(config, request));
	} catch (cause) {
		if (cause instanceof Refused) return reply(cause.status, { error: cause.message });
		// El mensaje solo lleva la ruta y el código de estado: ni claves ni datos.
		console.error('invite', cause instanceof Error ? cause.message : cause);
		return reply(502, { error: 'server' });
	}
}

/** @param {Request} request */
export const POST = (request) => respond(request, process.env);
