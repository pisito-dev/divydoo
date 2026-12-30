/**
 * Lo que comparten las funciones del servidor para hablar con Dexie Cloud. Empieza por «_» para
 * que Vercel no lo publique. La clave da acceso a todo: nunca sale de aquí.
 */

import { createHash, timingSafeEqual } from 'node:crypto';
import { report } from './_failures.js';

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
		/** Las filas de cualquier grupo con ese valor. @param {string} table @param {string} key @param {string} value @returns {Promise<Row[]>} */
		where: async (table, key, value) => (await call('GET', `${table}?${key}=${encodeURIComponent(value)}`)) ?? [],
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
		/** Borra la cuenta y todo lo que era solo suyo. @param {string} userId */
		removeUser: async (userId) => {
			const response = await fetch(`${config.url}/users/${encodeURIComponent(userId)}`, {
				method: 'DELETE',
				headers: { Authorization: `Bearer ${await serverToken(config)}` }
			});
			if (!response.ok && response.status !== 404) throw new Error(`Dexie Cloud DELETE users: ${response.status}`);
		},
		/** @param {string} userId */
		hasUser: async (userId) => {
			const response = await fetch(`${config.url}/users/${encodeURIComponent(userId)}`, { headers: { Authorization: `Bearer ${await serverToken(config)}` } });
			if (!response.ok && response.status !== 404) throw new Error(`Dexie Cloud GET users: ${response.status}`);
			return response.ok;
		},
		/** @param {string} table @param {string} id */
		remove: (table, id) => call('DELETE', `${table}/${encodeURIComponent(id)}`)
	};
}

/** Un «no» con su motivo, para que la app sepa explicarlo. */
export class Refused extends Error {
	/** @param {number} status @param {string} reason */
	constructor(status, reason) {
		super(reason);
		this.status = status;
	}
}

/** @param {unknown} email */
export const normalize = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

/**
 * Quién hace la petición, según Dexie Cloud. Nunca según lo que diga el navegador.
 * @param {Config} config @param {Request} request
 */
export async function whoIs(config, request) {
	const authorization = request.headers.get('authorization') ?? '';
	if (!/^Bearer \S+$/.test(authorization)) throw new Refused(401, 'login');
	const response = await fetch(`${config.url}/token/validate`, {
		headers: { Authorization: authorization, Origin: request.headers.get('origin') ?? '' }
	});
	const { valid, claims } = response.ok ? await response.json() : { valid: false, claims: undefined };
	if (valid !== true || typeof claims?.sub !== 'string' || !claims.sub) throw new Refused(401, 'login');
	return { userId: claims.sub, email: normalize(claims.email ?? claims.sub), name: claims.name };
}

/** Si ya ha entrado, y no solo está invitado. @param {Row} member */
export const isInside = (member) => Boolean(member.userId || member.accepted);

/** @param {string} text */
export const digest = (text) => createHash('sha256').update(text).digest();
/** Sin dar pistas por lo que tarda. @param {string} a @param {string} b */
export const sameSecret = (a, b) => timingSafeEqual(digest(a), digest(b));

/**
 * Si algo falla, no cuenta el qué.
 * @param {string} name @param {() => Promise<unknown>} work @param {Record<string, string | undefined>} env
 */
export async function attempt(name, work, env) {
	try {
		return reply(200, await work());
	} catch (cause) {
		if (cause instanceof Refused) return reply(cause.status, { error: cause.message });
		// El mensaje solo lleva la ruta y el código de estado: ni claves ni datos.
		console.error(name, cause instanceof Error ? cause.message : cause);
		await report(name, cause, env);
		return reply(502, { error: 'server' });
	}
}

/**
 * Lo que llama la app. Sin configurar contesta 503.
 * @param {string} name
 * @param {(config: Config, request: Request) => Promise<unknown>} handle
 * @param {Request} request
 * @param {Record<string, string | undefined>} env
 */
export async function answer(name, handle, request, env) {
	const config = configOf(env);
	if (!config) return reply(503, { error: 'config' });
	return attempt(name, () => handle(config, request), env);
}

/**
 * Las tareas de cada hora. Vercel manda CRON_SECRET: así no las puede lanzar cualquiera.
 * @param {string} name
 * @param {(config: Config) => Promise<unknown>} work
 * @param {Request} request
 * @param {Record<string, string | undefined>} env
 */
export async function scheduled(name, work, request, env) {
	const config = configOf(env);
	if (!config || !env.CRON_SECRET) return reply(503, { error: 'config' });
	if (!sameSecret(request.headers.get('authorization') ?? '', `Bearer ${env.CRON_SECRET}`)) return reply(401, { error: 'secret' });
	return attempt(name, () => work(config), env);
}
