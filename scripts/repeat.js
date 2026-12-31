/**
 * Same as Vercel's hourly job, by hand and with the database in .env. With a date it acts as if it were that day:
 * `npm run repeat 2027-02-01`.
 */
import { configOf } from '../api/_dexie.js';
import { run } from '../api/repeat.js';

const date = process.argv[2];
if (date && !/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error('La fecha va como 2027-02-01');
const config = configOf(process.env);
if (!config) throw new Error('VITE_DEXIE_CLOUD_URL, DEXIE_CLOUD_CLIENT_ID or DEXIE_CLOUD_CLIENT_SECRET missing in .env');
console.log(`${config.url} · ${date ?? 'today'} · expenses added: ${await run(config, date)}`);
