/** What the server functions share to answer: who is calling, whether they may, and what to say when something fails. */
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

/** A "no" with its reason, so the app can explain it. */
export class Refused extends Error {
	/** @param {number} status @param {string} reason */
	constructor(status, reason) {
		super(reason);
		this.status = status;
	}
}

/**
 * Who is making the request, according to Dexie Cloud. Never according to what the browser says.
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
/** Gives nothing away through how long it takes. @param {string} a @param {string} b */
export const sameSecret = (a, b) => timingSafeEqual(digest(a), digest(b));

/**
 * If something fails, it doesn't say what.
 * @param {string} name @param {() => Promise<unknown>} work @param {Record<string, string | undefined>} env
 */
export async function attempt(name, work, env) {
	try {
		return reply(200, await work());
	} catch (cause) {
		if (cause instanceof Refused) return reply(cause.status, { error: cause.message });
		// The message only has the path and the status code: no keys, no data.
		console.error(name, cause instanceof Error ? cause.message : cause);
		await report(name, cause, env);
		return reply(502, { error: 'server' });
	}
}

/**
 * What the app calls. Answers 503 when unconfigured.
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
 * The hourly jobs. Vercel sends CRON_SECRET, so not just anyone can trigger them.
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
