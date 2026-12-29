/**
 * Lo mismo que la tarea de cada hora de Vercel, con la base de datos de .env: al arrancar
 * `npm run dev` y a mano con `npm run rates`. Gasta de las mismas 1000 consultas al mes que la
 * app publicada, que usa 744: de aquí salen 100 como mucho, y nunca más de una por hora.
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
