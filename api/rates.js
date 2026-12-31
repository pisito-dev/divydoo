/**
 * Stores the rates of every currency. Vercel calls it every hour (vercel.json), which is how often Open Exchange
 * Rates updates them on its free plan. Locally: `npm run rates`.
 *
 * Phones never ask the service: they read what's stored here, which Dexie Cloud brings to them and works offline.
 * So it doesn't matter how many people use the app: the free plan has 1000 requests a month and, at one an hour at
 * most, there can't be more than 744.
 */
import { database } from './_dexie.js';
import { reply, scheduled } from './_http.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** The realm every user reads and only the server writes to. */
const PUBLIC = 'rlm-public';
/** One row per day. Expenses keep their own rate, so old ones aren't needed. */
const KEEP_DAYS = 370;
/** Just in case. Leaves room for the ones from `npm run rates`, which spend from the same account. */
const MAX_PER_MONTH = 800;

/** The ones that make sense, and none if the dollar is missing: they're all relative to it. @param {unknown} body */
function read(body) {
	const { timestamp, rates } = /** @type {Row} */ (body ?? {});
	const good = Object.entries(rates ?? {}).filter(([code, rate]) => /^[A-Z]{3}$/.test(code) && Number.isFinite(rate) && Number(rate) > 0);
	if (!Number.isInteger(timestamp) || good.length < 100 || rates.USD !== 1) throw new Error('Open Exchange Rates: respuesta rara');
	return { at: timestamp * 1000, rates: Object.fromEntries(good) };
}

/** The request count. The first time, the table doesn't exist: it's declared and waited for. @param {ReturnType<typeof database>} db */
async function countOf(db, wait = 1000) {
	for (let tries = 0; ; tries++) {
		try {
			return await db.get('rates', 'calls');
		} catch (cause) {
			if (tries === 6 || !/GET rates: (404|422)$/.test(String(cause))) throw cause;
			if (!tries) await db.declare('rates', 'id');
			await new Promise((done) => setTimeout(done, wait));
		}
	}
}

/**
 * Returns what it did: 'saved', or why it didn't ask.
 * @param {Config} config @param {string} appId @param {{ now?: Date, max?: number, wait?: number }} [options]
 * @returns {Promise<'saved' | 'already' | 'limit'>}
 */
export async function run(config, appId, { now = new Date(), max = MAX_PER_MONTH, wait } = {}) {
	const db = database(config);
	const hour = now.toISOString().slice(0, 13); // 2026-12-29T13
	const month = hour.slice(0, 7);
	const calls = await countOf(db, wait);
	// Vercel may call twice: only one request goes out in the same hour.
	if (calls?.hour === hour) return 'already';
	const count = calls?.month === month ? Number(calls?.count) || 0 : 0;
	if (count >= max) return 'limit';
	// Counted before asking: if something fails halfway, the request is already spent.
	await db.put('rates', { id: 'calls', realmId: PUBLIC, hour, month, count: count + 1 });

	const response = await fetch(`https://openexchangerates.org/api/latest.json?app_id=${encodeURIComponent(appId)}&prettyprint=false`);
	// The address carries the key: it mustn't show up in any message.
	if (!response.ok) throw new Error(`Open Exchange Rates: ${response.status}`);
	const { at, rates } = read(await response.json());
	const day = new Date(at).toISOString().slice(0, 10);
	const isNew = !(await db.get('rates', day));
	await db.put('rates', { id: day, realmId: PUBLIC, at, rates });

	if (isNew) {
		const oldest = new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString().slice(0, 10);
		for (const { id } of await db.list('rates', PUBLIC)) if (id < oldest) await db.remove('rates', id);
	}
	return 'saved';
}

/** @param {Request} request @param {Record<string, string | undefined>} env */
export async function respond(request, env) {
	const appId = env.OPENEXCHANGERATES_APP_ID;
	if (!appId) return reply(503, { error: 'config' });
	return scheduled('rates', async (config) => ({ result: await run(config, appId) }), request, env);
}

/** @param {Request} request */
export const GET = (request) => respond(request, process.env);
