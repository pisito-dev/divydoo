/** Lo que comparten las funciones del servidor para contestar: quién llama, si puede, y qué se dice si algo falla. */
import { createHash, timingSafeEqual } from 'node:crypto';
import { configOf, normalize } from './_dexie.js';
import { watchJobs } from './_alert.js';
import { report } from './_failures.js';

/** @typedef {import('./_dexie.js').Config} Config */

/** @param {number} status @param {unknown} body */
export const reply = (status, body) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
	});

/** Un «no» con su motivo, para que la app sepa explicarlo. */
export class Refused extends Error {
	/** @param {number} status @param {string} reason */
	constructor(status, reason) {
		super(reason);
		this.status = status;
	}
}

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
	return attempt(
		name,
		async () => {
			const done = await work(config);
			await watchJobs(name, config, env);
			return done;
		},
		env
	);
}
