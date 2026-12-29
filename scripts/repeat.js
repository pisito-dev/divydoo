/**
 * Lo mismo que la tarea nocturna de Vercel, a mano y con la base de datos de .env.
 * Con una fecha hace como si fuera ese día: `npm run repeat 2027-02-01`.
 */
import { configOf } from '../api/_dexie.js';
import { run, todayInSpain } from '../api/repeat.js';

const today = process.argv[2] ?? todayInSpain();
if (!/^\d{4}-\d\d-\d\d$/.test(today)) throw new Error('La fecha va como 2027-02-01');
const config = configOf(process.env);
if (!config) throw new Error('Faltan VITE_DEXIE_CLOUD_URL, DEXIE_CLOUD_CLIENT_ID o DEXIE_CLOUD_CLIENT_SECRET en .env');
console.log(`${config.url} · ${today} · gastos apuntados: ${await run(config, today)}`);
