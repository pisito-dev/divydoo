/**
 * Hablar con Dexie Cloud desde el servidor. Empieza por «_» para que Vercel no lo publique.
 * La clave da acceso a todo: nunca sale de aquí.
 */

/** @typedef {{ url: string, id: string, secret: string }} Config */
/** @typedef {Record<string, any>} Row */

/** Sin alguna de las tres, nada. @param {Record<string, string | undefined>} env @returns {Config | undefined} */
export function configOf(env) {
	const url = (env.VITE_DEXIE_CLOUD_URL ?? '').replace(/\/$/, '');
	const { DEXIE_CLOUD_CLIENT_ID: id, DEXIE_CLOUD_CLIENT_SECRET: secret } = env;
	return url && id && secret ? { url, id, secret } : undefined;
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
export function database(config) {
	/**
	 * Undefined si no existe. El error dice qué se hacía y con qué código, nunca con qué datos.
	 * @param {string} method @param {string} path @param {{ body?: unknown, type?: string }} [options]
	 */
	async function call(method, path, { body, type = 'application/json' } = {}) {
		const response = await fetch(`${config.url}/${path}`, {
			method,
			headers: { Authorization: `Bearer ${await serverToken(config)}`, ...(body ? { 'Content-Type': type } : {}) },
			body: body ? JSON.stringify(body) : undefined
		});
		if (response.status === 404 && method === 'GET') return undefined;
		if (!response.ok) throw new Error(`Dexie Cloud ${method} ${path.replace(/^all\//, '').split(/[/?]/)[0]}: ${response.status}`);
		return method === 'GET' ? response.json() : undefined;
	}
	/** @param {string} table @param {string} id */
	const rowPath = (table, id) => `all/${table}/${encodeURIComponent(id)}`;
	/** @param {string} userId */
	const userPath = (userId) => `users/${encodeURIComponent(userId)}`;

	return {
		/** @param {string} table @param {string} id @returns {Promise<Row | undefined>} */
		get: (table, id) => call('GET', rowPath(table, id)),
		/** @param {string} table @param {string} realmId @returns {Promise<Row[]>} */
		list: async (table, realmId) => (await call('GET', `all/${table}?realmId=${encodeURIComponent(realmId)}`)) ?? [],
		/** Las filas de cualquier grupo con ese valor. @param {string} table @param {string} key @param {string} value @returns {Promise<Row[]>} */
		where: async (table, key, value) => (await call('GET', `all/${table}?${key}=${encodeURIComponent(value)}`)) ?? [],
		/** La tabla entera, de todos los grupos. @param {string} table @returns {Promise<Row[]>} */
		all: async (table) => (await call('GET', `all/${table}`)) ?? [],
		/** Reemplaza las filas enteras. @param {string} table @param {Row[]} rows */
		put: (table, ...rows) => call('POST', `all/${table}`, { body: rows }),
		/** @param {string} table @param {string} id */
		remove: (table, id) => call('DELETE', rowPath(table, id)),
		/**
		 * Declara una tabla en la que solo escribe el servidor: las demás las crea la app al guardar
		 * algo en ellas. Lo mismo que `npx dexie-cloud import`: solo añade. Tarda un momento.
		 * @param {string} table @param {string} key
		 */
		declare: (table, key) => call('POST', 'import', { body: { schema: { [table]: key } }, type: 'application/x-tson' }),
		/** @param {string} userId */
		hasUser: async (userId) => Boolean(await call('GET', userPath(userId))),
		/** Borra la cuenta y todo lo que era solo suyo. Si ya no existe, no pasa nada. @param {string} userId */
		removeUser: (userId) =>
			call('DELETE', userPath(userId)).catch((cause) => {
				if (!/: 404$/.test(String(cause))) throw cause;
			})
	};
}

const SHARED = 'rlm~';
/** Dónde está lo de un grupo compartido. Lo mismo que `getTiedRealmId` en la app. @param {string} groupId */
export const realmOf = (groupId) => SHARED + groupId;
/** El grupo de ese espacio, o nada si no es de un grupo compartido. @param {string} [realmId] */
export const groupIdOf = (realmId) => (realmId?.startsWith(SHARED) ? realmId.slice(SHARED.length) : undefined);

/** @param {unknown} email */
export const normalize = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

/** Si ya ha entrado, y no solo está invitado. @param {Row} member */
export const isInside = (member) => Boolean(member.userId || member.accepted);
