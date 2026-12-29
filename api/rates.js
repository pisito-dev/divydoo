/**
 * Guarda el cambio de todas las monedas. Vercel la llama cada hora (vercel.json), que es cada
 * cuánto lo actualiza Open Exchange Rates en su plan gratis. En local: `npm run rates`.
 *
 * Los móviles nunca le preguntan al servicio: leen lo guardado aquí, que Dexie Cloud les lleva
 * solo y sirve sin conexión. Así da igual cuánta gente use la app: el plan gratis tiene 1000
 * consultas al mes y, a una por hora como mucho, no pueden salir más de 744.
 */
import { configOf, database, reply } from './_dexie.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** El realm que todos los usuarios leen y en el que solo escribe el servidor. */
const PUBLIC = 'rlm-public';
/** Una fila por día. Los gastos guardan su propio cambio, así que las viejas no hacen falta. */
const KEEP_DAYS = 370;
/** Por si acaso. Deja sitio para las de `npm run rates`, que gastan de la misma cuenta. */
const MAX_PER_MONTH = 800;

/** Las que se entienden, y ninguna si falta el dólar: van todas respecto a él. @param {unknown} body */
function read(body) {
	const { timestamp, rates } = /** @type {Row} */ (body ?? {});
	const good = Object.entries(rates ?? {}).filter(([code, rate]) => /^[A-Z]{3}$/.test(code) && Number.isFinite(rate) && Number(rate) > 0);
	if (!Number.isInteger(timestamp) || good.length < 100 || rates.USD !== 1) throw new Error('Open Exchange Rates: respuesta rara');
	return { at: timestamp * 1000, rates: Object.fromEntries(good) };
}

/** La cuenta de consultas. La primera vez, la tabla no existe: se declara y se espera a que esté. @param {ReturnType<typeof database>} db */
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
 * Devuelve qué ha hecho: 'saved', o por qué no ha preguntado.
 * @param {Config} config @param {string} appId @param {{ now?: Date, max?: number, wait?: number }} [options]
 * @returns {Promise<'saved' | 'already' | 'limit'>}
 */
export async function run(config, appId, { now = new Date(), max = MAX_PER_MONTH, wait } = {}) {
	const db = database(config);
	const hour = now.toISOString().slice(0, 13); // 2026-12-29T13
	const month = hour.slice(0, 7);
	const calls = await countOf(db, wait);
	// Vercel puede llamar dos veces: en la misma hora solo se pregunta una.
	if (calls?.hour === hour) return 'already';
	const count = calls?.month === month ? Number(calls?.count) || 0 : 0;
	if (count >= max) return 'limit';
	// Se cuenta antes de preguntar: si algo falla a medias, la consulta ya está gastada.
	await db.put('rates', { id: 'calls', realmId: PUBLIC, hour, month, count: count + 1 });

	const response = await fetch(`https://openexchangerates.org/api/latest.json?app_id=${encodeURIComponent(appId)}&prettyprint=false`);
	// La dirección lleva la clave: que no salga en ningún mensaje.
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
	const config = configOf(env);
	const appId = env.OPENEXCHANGERATES_APP_ID;
	if (!config || !env.CRON_SECRET || !appId) return reply(503, { error: 'config' });
	if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) return reply(401, { error: 'secret' });
	try {
		return reply(200, { result: await run(config, appId) });
	} catch (cause) {
		console.error('rates', cause instanceof Error ? cause.message : 'error');
		return reply(502, { error: 'server' });
	}
}

/** @param {Request} request */
export const GET = (request) => respond(request, process.env);
