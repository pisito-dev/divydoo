/**
 * Apunta los gastos que se repiten. Vercel la llama cada noche (vercel.json), así que salen
 * aunque nadie abra la app. En local: `npm run repeat`.
 *
 * Quien se repite es siempre el último de la serie. Al apuntar el siguiente, que es una copia,
 * le pasa la repetición. Vercel puede saltarse una noche o llamar dos veces: por eso se apunta
 * todo lo que falte, y el id sale de la serie y la fecha, para no apuntarlo dos veces.
 */
import { firstDate, isRepeat, nextDate, repeatId, splitAmong, splitsOfNext } from '../src/lib/repeat.js';
import { configOf, database, reply } from './_dexie.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** Por gasto y noche. Si faltan más, siguen la noche siguiente. */
const MAX = 60;

/** @param {unknown} email */
const normalize = (email) => (typeof email === 'string' ? email.trim().toLowerCase() : '');

/** El día que es para quien usa la app: el servidor va en UTC. */
export const todayInSpain = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());

/**
 * Las filas que hay que guardar. Primero lo nuevo: si se corta a medias, nada se pierde.
 * @param {{ groups: Row[], people: Row[], members: Row[], expenses: Row[] }} data
 * @param {string} today
 * @returns {{ rows: Row[], added: number }}
 */
export function plan({ groups, people, members, expenses }, today) {
	const groupOf = new Map(groups.map((g) => [g.id, g]));
	const known = new Set(expenses.map((e) => e.id));
	/** @type {Row[]} */
	const rows = [];
	let added = 0;

	/** Lo mismo que `hasLeft` en src/lib/people.ts. @param {string} id @param {Row} group */
	const isIn = (id, group) => {
		const person = people.find((p) => p.id === id && p.groupId === group.id);
		if (!person || person.leftAt) return false;
		const email = normalize(person.email);
		const inside = members.filter((m) => m.realmId === `rlm~${group.id}`).map((m) => normalize(m.email));
		return !email || !inside.length || inside.includes(email);
	};

	/** @param {Row} expense */
	function advance(expense) {
		const { repeat, series } = expense;
		// Lo escribe la app de cualquiera del grupo: aquí no se da nada por bueno.
		if (!isRepeat(repeat) || !series || repeat.next > today) return;
		const group = groupOf.get(expense.groupId);
		if (!group || group.realmId !== expense.realmId) return;

		if (group.archivedAt) {
			// Se salta: al recuperarlo no se apuntan de golpe los de en medio.
			rows.push({ ...expense, repeat: { ...repeat, next: firstDate(repeat, repeat.next, today) } });
			return;
		}
		// Sin quien lo pagaba no se sabe quién paga: espera, y la app avisa. Al elegir a otra
		// persona, la noche siguiente se apuntan los que falten.
		const paidBy = repeat.paidBy ?? expense.paidBy;
		if (!isIn(paidBy, group)) return;
		// A quien ya no está no se le sigue cobrando: lo pagan entre los que quedan.
		const left = Object.keys(expense.splits).some((id) => expense.splits[id] && !isIn(id, group));
		const among = left ? splitAmong(/** @type {any} */ (expense), (id) => isIn(id, group)) : undefined;
		// Si no queda nadie más que quien paga, no hay nada que compartir.
		if (among === null || (among && Object.keys(among.splits).every((id) => id === paidBy))) {
			rows.push({ ...expense, repeat: null });
			return;
		}

		/** @type {Row[]} */
		const chain = [expense];
		for (let last = expense; last.repeat?.next <= today && chain.length <= MAX; last = chain[0]) {
			const date = last.repeat.next;
			const id = repeatId(series, date);
			if (id === expense.id) {
				// Es él mismo: se le ha cambiado la repetición donde aún era el día de antes.
				chain[0] = { ...last, repeat: { ...last.repeat, next: nextDate(repeat, date) } };
				continue;
			}
			chain[0] = { ...last, repeat: null };
			if (known.has(id)) break; // ya se apuntó, y la repetición la lleva ese u otro posterior
			known.add(id);
			chain.unshift({
				...last,
				id,
				date,
				createdAt: Date.now() + chain.length,
				splits: splitsOfNext(/** @type {any} */ (last)),
				...(chain.length === 1 ? among : undefined),
				paidBy,
				repeat: { every: repeat.every, unit: repeat.unit, day: repeat.day, next: nextDate(repeat, date) }
			});
		}
		added += chain.length - 1;
		rows.push(...chain);
	}

	for (const expense of expenses) {
		try {
			advance(expense);
		} catch {
			// Una fila mal hecha no deja a los demás grupos sin los suyos.
			console.error('repeat: gasto con datos que no se entienden');
		}
	}
	return { rows, added };
}

/** Devuelve cuántos ha apuntado. @param {Config} config @param {string} [today] */
export async function run(config, today = todayInSpain()) {
	const db = database(config);
	const [groups, people, members, expenses] = await Promise.all(
		['groups', 'people', 'members', 'expenses'].map((table) => db.all(table))
	);
	const { rows, added } = plan({ groups, people, members, expenses }, today);
	if (rows.length) await db.put('expenses', ...rows);
	return added;
}

/** @param {Request} request @param {Record<string, string | undefined>} env */
export async function respond(request, env) {
	const config = configOf(env);
	if (!config || !env.CRON_SECRET) return reply(503, { error: 'config' });
	// Vercel manda este secreto. Así no la puede lanzar cualquiera.
	if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) return reply(401, { error: 'secret' });
	try {
		return reply(200, { added: await run(config) });
	} catch (cause) {
		console.error('repeat', cause instanceof Error ? cause.message : cause);
		return reply(502, { error: 'server' });
	}
}

/** @param {Request} request */
export const GET = (request) => respond(request, process.env);
