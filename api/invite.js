/**
 * Entrar en un grupo con su enlace. Es lo único de la app que corre en un servidor (Vercel):
 * Dexie Cloud solo deja dar acceso sin invitar por email con la clave de la base de datos.
 *
 * Esa clave lo puede todo, así que aquí no se devuelve nada que no haga falta, y solo se
 * escribe después de comprobar el código del enlace y la sesión de quien entra.
 *
 *   { groupId, code }            -> nombre del grupo y de sus personas
 *   { groupId, code, personId }  -> da acceso a esa persona. Necesita la sesión de Dexie.
 */

/** @typedef {{ url: string, id: string, secret: string }} Config */
/** @typedef {Record<string, any>} Row */

/** Lo mismo que `guestPermissions` en src/lib/data.ts. Hay un test que lo comprueba. */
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

/** @type {{ token: string, until: number, url: string } | undefined} */
let session;

/** @param {Config} config */
async function serverToken({ url, id, secret }) {
	if (session && session.url === url && session.until > Date.now()) return session.token;
	const response = await fetch(`${url}/token`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			grant_type: 'client_credentials',
			scopes: ['ACCESS_DB', 'GLOBAL_READ', 'GLOBAL_WRITE'],
			client_id: id,
			client_secret: secret
		})
	});
	if (!response.ok) throw new Error(`Dexie Cloud /token: ${response.status}`);
	const { accessToken } = await response.json();
	// Dura una hora. Se renueva antes para no apurar.
	session = { token: accessToken, until: Date.now() + 45 * 60_000, url };
	return accessToken;
}

/** @param {Config} config */
function database(config) {
	/** @param {string} method @param {string} path @param {unknown} [body] */
	async function call(method, path, body) {
		const response = await fetch(`${config.url}/all/${path}`, {
			method,
			headers: {
				Authorization: `Bearer ${await serverToken(config)}`,
				...(body ? { 'Content-Type': 'application/json' } : {})
			},
			body: body ? JSON.stringify(body) : undefined
		});
		if (response.status === 404 && method === 'GET') return undefined;
		if (!response.ok) throw new Error(`Dexie Cloud ${method} ${path.split(/[/?]/)[0]}: ${response.status}`);
		return method === 'GET' ? response.json() : undefined;
	}
	return {
		/** @param {string} table @param {string} id @returns {Promise<Row | undefined>} */
		get: (table, id) => call('GET', `${table}/${encodeURIComponent(id)}`),
		/** @param {string} table @param {string} realmId @returns {Promise<Row[]>} */
		list: async (table, realmId) => (await call('GET', `${table}?realmId=${encodeURIComponent(realmId)}`)) ?? [],
		/** Reemplaza la fila entera. @param {string} table @param {Row} row */
		put: (table, row) => call('POST', table, [row]),
		/** @param {string} table @param {string} id */
		remove: (table, id) => call('DELETE', `${table}/${encodeURIComponent(id)}`)
	};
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
	const { groupId, code, personId } = (await request.json().catch(() => undefined)) ?? {};
	if (![groupId, code, personId ?? 'x'].every((v) => typeof v === 'string' && /^[\w-]{1,64}$/.test(v)))
		throw new Refused(404, 'link');

	const db = database(config);
	const group = await db.get('groups', groupId);
	// La misma respuesta si no existe, si se ha anulado o si el código no es ese: no da pistas.
	if (!group?.inviteCode || !sameCode(group.inviteCode, code) || group.archivedAt) throw new Refused(404, 'link');
	const realmId = `rlm~${groupId}`;
	if (group.realmId !== realmId) throw new Refused(404, 'link');

	const [rows, members] = await Promise.all([db.list('people', realmId), db.list('members', realmId)]);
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

/** @param {number} status @param {unknown} body */
const reply = (status, body) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
	});

/** @param {Request} request @param {Record<string, string | undefined>} env */
export async function respond(request, env) {
	const config = {
		url: (env.VITE_DEXIE_CLOUD_URL ?? '').replace(/\/$/, ''),
		id: env.DEXIE_CLOUD_CLIENT_ID ?? '',
		secret: env.DEXIE_CLOUD_CLIENT_SECRET ?? ''
	};
	if (!config.url || !config.id || !config.secret) return reply(503, { error: 'config' });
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
