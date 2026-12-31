/**
 * Talking to Dexie Cloud from the server. Starts with "_" so that Vercel doesn't publish it. The key gives access
 * to everything: it never leaves here.
 */

/** @typedef {{ url: string, id: string, secret: string }} Config */
/** @typedef {Record<string, any>} Row */

/** Nothing unless all three are set. @param {Record<string, string | undefined>} env @returns {Config | undefined} */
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
	// Lasts an hour. Renewed earlier so as not to cut it close.
	session = { token: accessToken, until: Date.now() + 45 * 60_000, url };
	return accessToken;
}

/** @param {Config} config */
export function database(config) {
	/**
	 * Undefined if it doesn't exist. The error says what was being done and the status code, never which data.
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
		/** The rows of any group with that value. @param {string} table @param {string} key @param {string} value @returns {Promise<Row[]>} */
		where: async (table, key, value) => (await call('GET', `all/${table}?${key}=${encodeURIComponent(value)}`)) ?? [],
		/** The whole table, from every group. @param {string} table @returns {Promise<Row[]>} */
		all: async (table) => (await call('GET', `all/${table}`)) ?? [],
		/** Replaces whole rows. @param {string} table @param {Row[]} rows */
		put: (table, ...rows) => call('POST', `all/${table}`, { body: rows }),
		/** @param {string} table @param {string} id */
		remove: (table, id) => call('DELETE', rowPath(table, id)),
		/**
		 * Declares a table only the server writes to: the app creates the others when it saves something in them.
		 * Same as `npx dexie-cloud import`: it only adds. Takes a moment.
		 * @param {string} table @param {string} key
		 */
		declare: (table, key) => call('POST', 'import', { body: { schema: { [table]: key } }, type: 'application/x-tson' }),
		/** @param {string} userId */
		hasUser: async (userId) => Boolean(await call('GET', userPath(userId))),
		/** Deletes the account and everything that was only theirs. Fine if it no longer exists. @param {string} userId */
		removeUser: (userId) =>
			call('DELETE', userPath(userId)).catch((cause) => {
				if (!/: 404$/.test(String(cause))) throw cause;
			})
	};
}

const SHARED = 'rlm~';
/** Where a shared group's data lives. Same as `getTiedRealmId` in the app. @param {string} groupId */
export const realmOf = (groupId) => SHARED + groupId;
/** The group of that realm, or nothing if it isn't a shared group's. @param {string} [realmId] */
export const groupIdOf = (realmId) => (realmId?.startsWith(SHARED) ? realmId.slice(SHARED.length) : undefined);

/** @param {unknown} email */
export const normalize = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

/** Whether they have joined, not just been invited. @param {Row} member */
export const isInside = (member) => Boolean(member.userId || member.accepted);
