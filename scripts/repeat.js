/**
 * Lo mismo que la tarea de cada hora de Vercel, a mano y con la base de datos de .env.
 * Con una fecha hace como si fuera ese día: `npm run repeat 2027-02-01`.
 */
import { configOf } from '../api/_dexie.js';
import { run } from '../api/repeat.js';

const date = process.argv[2];
if (date && !/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error('La fecha va como 2027-02-01');
const config = configOf(process.env);
if (!config) throw new Error('Faltan VITE_DEXIE_CLOUD_URL, DEXIE_CLOUD_CLIENT_ID o DEXIE_CLOUD_CLIENT_SECRET en .env');
console.log(`${config.url} · ${date ?? 'hoy'} · gastos apuntados: ${await run(config, date)}`);
