/**
 * Lo que comparten las funciones del servidor para hablar con Dexie Cloud. Empieza por «_» para
 * que Vercel no lo publique. La clave da acceso a todo: nunca sale de aquí.
 */

/** @typedef {{ url: string, id: string, secret: string }} Config */
/** @typedef {Record<string, any>} Row */

/** Sin alguna de las tres, nada. @param {Record<string, string | undefined>} env @returns {Config | undefined} */
export function configOf(env) {
	const url = (env.VITE_DEXIE_CLOUD_URL ?? '').replace(/\/$/, '');
	const { DEXIE_CLOUD_CLIENT_ID: id, DEXIE_CLOUD_CLIENT_SECRET: secret } = env;
	return url && id && secret ? { url, id, secret } : undefined;
}

/** @param {number} status @param {unknown} body */
export const reply = (status, body) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
	});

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
		/** La tabla entera, de todos los grupos. @param {string} table @returns {Promise<Row[]>} */
		all: async (table) => (await call('GET', table)) ?? [],
		/** Reemplaza las filas enteras. @param {string} table @param {Row[]} rows */
		put: (table, ...rows) => call('POST', table, rows),
		/**
		 * Declara una tabla en la que solo escribe el servidor: las demás las crea la app al guardar
		 * algo en ellas. Lo mismo que `npx dexie-cloud import`: solo añade. Tarda un momento.
		 * @param {string} table @param {string} key
		 */
		declare: async (table, key) => {
			const response = await fetch(`${config.url}/import`, {
				method: 'POST',
				headers: { Authorization: `Bearer ${await serverToken(config)}`, 'Content-Type': 'application/x-tson' },
				body: JSON.stringify({ schema: { [table]: key } })
			});
			if (!response.ok) throw new Error(`Dexie Cloud /import: ${response.status}`);
		},
		/** @param {string} table @param {string} id */
		remove: (table, id) => call('DELETE', `${table}/${encodeURIComponent(id)}`)
	};
}
