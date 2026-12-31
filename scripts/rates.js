/**
 * Same as Vercel's hourly job, with the database in .env: when `npm run dev` starts, and by hand with `npm run
 * rates`. It spends the same 1000 requests a month as the published app, which uses 744: at most 100 come from
 * here, and never more than one an hour.
 */
import { fileURLToPath } from 'node:url';
import { configOf } from '../api/_dexie.js';
import { run } from '../api/rates.js';

const text = { saved: 'saved', already: 'already requested this hour', limit: "this month's 100 requests are used up" };

/** @param {Record<string, string | undefined>} env */
export async function refresh(env) {
	const config = configOf(env);
	const appId = env.OPENEXCHANGERATES_APP_ID;
	if (!config || !appId) return 'Exchange rates: OPENEXCHANGERATES_APP_ID or the Dexie Cloud variables are missing in .env';
	return `Exchange rates: ${text[await run(config, appId, { max: 100 })]}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(await refresh(process.env));
