/**
 * Un correo a quien mantiene la app cuando falla algo del servidor, o cuando una de las tareas de cada hora deja de
 * ejecutarse. Sin configurar (SMTP_USER, SMTP_PASSWORD y ALERT_EMAIL), nada.
 */
import { createTransport } from 'nodemailer';
import { configOf, database } from './_dexie.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */
/** @typedef {Record<string, string | undefined>} Env */

const HOST = 'smtp.fastmail.com';
const HOUR = 3_600_000;
/** La hora de cada tarea se apunta solo de vez en cuando: esa fila les llega a todos los móviles. */
const MARK_EVERY = 5 * HOUR;
const STOPPED_AFTER = 12 * HOUR;
/** @type {Record<string, string>} */
const OTHER = { repeat: 'rates', rates: 'repeat' };
/** @type {Record<string, string>} */
const JOBS = { repeat: 'los gastos que se repiten', rates: 'el cambio de moneda' };

/** Lo que hay que recordar de una vez a otra. Va con los cambios de moneda, que es donde solo escribe el servidor. @param {Config} config */
export function memory(config) {
	const db = database(config);
	return {
		read: async () => (await db.get('rates', 'health')) ?? {},
		/** @param {Row} row */
		write: (row) => db.put('rates', { ...row, id: 'health', realmId: 'rlm-public' })
	};
}

/** @param {Env} env */
export const ready = ({ SMTP_USER, SMTP_PASSWORD, ALERT_EMAIL }) => Boolean(SMTP_USER && SMTP_PASSWORD && ALERT_EMAIL);

/** Devuelve si está configurado. @param {{ subject: string, text: string }} mail @param {Env} env */
export async function sendMail({ subject, text }, env) {
	if (!ready(env)) return false;
	const user = env.SMTP_USER ?? '';
	const transport = createTransport({
		host: HOST,
		port: 465,
		secure: true,
		auth: { user, pass: env.SMTP_PASSWORD },
		connectionTimeout: 5000,
		greetingTimeout: 5000,
		socketTimeout: 5000
	});
	await transport.sendMail({ from: { name: 'Divydoo', address: user }, to: env.ALERT_EMAIL, subject, text });
	return true;
}

/**
 * Como mucho, un correo al día por cada cosa. Nunca falla.
 * @param {string} kind @param {{ subject: string, text: string }} mail @param {Env} env @param {Date} [now]
 */
export async function alert(kind, mail, env, now = new Date()) {
	if (!ready(env)) return;
	const day = now.toISOString().slice(0, 10);
	const config = configOf(env);
	try {
		const health = config && (await memory(config).read());
		if (health?.alerted?.[kind] === day) return;
		// Se apunta antes: mejor quedarse sin un correo que recibir uno cada hora.
		if (config) await memory(config).write({ ...health, alerted: { ...health?.alerted, [kind]: day } });
	} catch {
		// Sin base de datos no se sabe si ya se ha mandado: solo a una hora.
		if (now.getUTCHours() !== 8) return;
	}
	try {
		await sendMail(mail, env);
	} catch (cause) {
		console.warn('alert: no se ha podido mandar', /** @type {{ code?: string }} */ (cause)?.code ?? '');
	}
}

/**
 * Cada tarea apunta que ha acabado bien y mira si la otra ha dejado de hacerlo. Nunca falla.
 * @param {string} name @param {Config} config @param {Env} env @param {Date} [now]
 */
export async function watchJobs(name, config, env, now = new Date()) {
	if (!ready(env)) return;
	const other = OTHER[name];
	/** @param {Row} health @param {string} job */
	const age = (health, job) => now.getTime() - Number(health.jobs?.[job] ?? NaN);
	try {
		const health = await memory(config).read();
		if (!(age(health, name) < MARK_EVERY)) await memory(config).write({ ...health, jobs: { ...health.jobs, [name]: now.getTime() } });
		if (!(age(health, other) > STOPPED_AFTER)) return;
	} catch {
		return console.warn('alert: no se ha podido mirar la otra tarea');
	}
	await alert(`${other}-stopped`, {
		subject: `Divydoo: se ha parado ${JOBS[other]}`,
		text: `Hace más de 12 horas que no se ejecuta bien /api/${other}.\n\nMira en Vercel, en Logs y en Cron Jobs.`
	}, env, now);
}
