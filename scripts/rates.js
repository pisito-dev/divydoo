/**
 * Same as Vercel's hourly job, with the database in .env: when `npm run dev` starts, and by hand with `npm run
 * rates`. It spends the same 1000 requests a month as the published app, which uses 744: at most 100 come from
 * here, and never more than one an hour.
 */
import { fileURLToPath } from 'node:url';
import { configOf } from '../api/_dexie.js';
import { run } from '../api/rates.js';

const text = { saved: 'guardados', already: 'ya se han pedido en esta hora', limit: 'se han gastado las 100 consultas de este mes' };

/** @param {Record<string, string | undefined>} env */
export async function refresh(env) {
	const config = configOf(env);
	const appId = env.OPENEXCHANGERATES_APP_ID;
	if (!config || !appId) return 'Cambios de moneda: faltan OPENEXCHANGERATES_APP_ID o las variables de Dexie Cloud en .env';
	return `Cambios de moneda: ${text[await run(config, appId, { max: 100 })]}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await refresh(process.env));
