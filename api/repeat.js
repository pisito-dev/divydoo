/**
 * Apunta los gastos que se repiten. Vercel la llama cada hora (vercel.json), así que salen
 * aunque nadie abra la app. En local: `npm run repeat`.
 *
 * Quien se repite es siempre el último de la serie. Al apuntar el siguiente, que es una copia,
 * le pasa la repetición. Vercel puede saltarse una vez o llamar dos: por eso se apunta
 * todo lo que falte, y el id sale de la serie y la fecha, para no apuntarlo dos veces.
 */
import { firstDate, isForNext, isRepeat, moneyOf, nextDate, nextOf, passOn, repeatId, sameMoney, splitAmong, splitsOfNext, stoppedBy } from '../src/lib/repeat.js';
import { same } from '../src/lib/same.js';
import { database, normalize, realmOf } from './_dexie.js';
import { report } from './_failures.js';
import { scheduled } from './_http.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** Por gasto y vez. Si faltan más, siguen en la siguiente. */
const MAX = 60;

const SPAIN = 'Europe/Madrid';

/** Qué día es en esa zona horaria. Si no existe, el de España. @param {unknown} [zone] @returns {string} */
export function todayIn(zone = SPAIN) {
	try {
		return new Intl.DateTimeFormat('en-CA', { timeZone: String(zone) }).format(new Date());
	} catch {
		return todayIn();
	}
}

/**
 * Lo que hay que guardar por cada gasto: `rows`, con lo nuevo primero por si se corta a medias, y
 * `before`, cómo estaban los que se cambian, para comprobar justo antes de guardar que nadie los ha tocado.
 * @param {{ groups: Row[], people: Row[], members: Row[], expenses: Row[] }} data
 * @param {(zone?: string) => string} todayIn
 * @param {(cause: unknown) => void} [onBad] por cada gasto que no se entiende
 * @returns {{ before: Row[], rows: Row[], added: number }[]}
 */
export function plan({ groups, people, members, expenses }, todayIn, onBad = () => {}) {
	const groupOf = new Map(groups.map((g) => [g.id, g]));
	const known = new Set(expenses.map((e) => e.id));
	/** @type {{ before: Row[], rows: Row[], added: number }[]} */
	const changes = [];
	/** Las series a las que se les acaba de pasar un cambio: lo demás, a la siguiente. */
	const busy = new Set();

	/** Lo mismo que `hasLeft` en src/lib/people.ts. @param {string} id @param {Row} group */
	const isIn = (id, group) => {
		const person = people.find((p) => p.id === id && p.groupId === group.id);
		if (!person || person.leftAt) return false;
		const email = normalize(person.email);
		const inside = members.filter((m) => m.realmId === realmOf(group.id)).map((m) => normalize(m.email));
		return !email || !inside.length || inside.includes(email);
	};

	/**
	 * Lo de los siguientes se ha cambiado sin conexión en uno que ya no lleva la repetición: el cambio pasa a quien la lleva.
	 * @param {Row} expense @param {Row} stopped el mismo, ya sin repetición
	 */
	function handOver(expense, stopped) {
		const heir = expenses.find((e) => e.repeat && e.series === expense.series && e.groupId === expense.groupId && e.id !== expense.id);
		if (heir) changes.push({ before: [heir, expense], rows: [{ ...heir, repeat: { ...heir.repeat, then: expense.repeat.then } }, stopped], added: 0 });
		else changes.push({ before: [expense], rows: [stopped], added: 0 });
	}

	/**
	 * Lo cambiado para los siguientes ha llegado cuando ya se había apuntado alguno: se le pasa a los que nadie
	 * ha tocado y a quien lleva la repetición. Los apuntados no se borran.
	 * @param {Row} expense
	 */
	function catchUp(expense) {
		const { forNext, series } = expense;
		if (!forNext || !series || !isForNext(forNext)) return;
		const group = groupOf.get(expense.groupId);
		if (!group || group.archivedAt || group.realmId !== expense.realmId) return;
		const later = expenses
			.filter((e) => e.series === series && e.groupId === expense.groupId && e.date > expense.date)
			.sort((a, b) => a.date.localeCompare(b.date));
		// Si no hay ninguno, el siguiente saldrá ya bien.
		if (!later.length || (isRepeat(expense.repeat) && !later.some((e) => e.repeat))) return;
		busy.add(series);

		/** @type {any} */
		let money = 'now' in forNext ? moneyOf(forNext.now) : undefined;
		/** @param {any} row */
		const untouched = (row) => 'was' in forNext && forNext.was.some((was) => sameMoney(was, row));
		/** @type {Row[]} */
		const before = [];
		/** @type {Row[]} */
		const rows = [];
		for (const row of later) {
			if (money) money = { ...money, splits: splitsOfNext(money) };
			let changed = row;
			if (money && untouched(row)) {
				const { shares: _, ...rest } = row;
				changed = { ...rest, ...money };
			}
			if (row.repeat) changed = { ...changed, repeat: 'stop' in forNext ? null : repeatAfter(expense, row, changed, untouched, money) };
			if (same(changed, row)) continue;
			before.push(row);
			rows.push(changed);
		}
		changes.push({ before: [...before, expense], rows: [...rows, settled(expense)], added: 0 });
	}

	/**
	 * La repetición de quien la lleva, `row`, que ha quedado como `changed`.
	 * @param {Row} expense @param {Row} row @param {any} changed @param {(row: any) => boolean} untouched @param {any} money
	 */
	function repeatAfter({ repeat }, row, changed, untouched, money) {
		const next = moneyOf(nextOf(/** @type {any} */ (row)));
		const following = untouched(next) ? money : next;
		const { then: _, ...rule } = row.repeat;
		// También se ha cambiado cada cuánto.
		const moved = isRepeat(repeat) && ['every', 'unit', 'day'].some((key) => /** @type {any} */ (repeat)[key] !== rule[key]);
		const kept = moved ? passOn(repeat, firstDate(repeat, row.date, todayIn(repeat.zone))) : rule;
		return sameMoney(following, changed) ? kept : { ...kept, then: following };
	}

	/** Ya no lleva la repetición. @param {Row} expense @returns {Row} */
	function settled({ forNext: _, ...expense }) {
		return /** @type {Row} */ ({ ...expense, repeat: null });
	}

	/** @param {Row} expense */
	function advance(expense) {
		const { repeat, series } = expense;
		// Lo escribe la app de cualquiera del grupo: aquí no se da nada por bueno.
		if (!isRepeat(repeat) || !series || busy.has(series)) return;
		const today = todayIn(repeat.zone);
		if (repeat.next > today) return;
		const group = groupOf.get(expense.groupId);
		if (!group || group.realmId !== expense.realmId) return;

		// Sin quien lo pagaba no se sabe quién paga: espera, y al elegir a otra persona se apuntan
		// los que falten.
		const stopped = stoppedBy(/** @type {any} */ (expense), (id) => isIn(id, group));
		if (stopped === 'payer' && !group.archivedAt) return;
		if (stopped || group.archivedAt) {
			// Se salta: si vuelve la gente o se recupera el grupo, no se apuntan de golpe los de en medio.
			const next = firstDate(repeat, repeat.next, today);
			changes.push({ before: [expense], rows: [{ ...expense, repeat: { ...repeat, next } }], added: 0 });
			return;
		}
		// A quien ya no está no se le sigue cobrando: lo pagan entre los que quedan.
		/** @type {Row} */
		let last = nextOf(/** @type {any} */ (expense));
		const left = Object.keys(last.splits).some((id) => last.splits[id] && !isIn(id, group));
		if (left) last = { ...last, ...splitAmong(/** @type {any} */ (last), (id) => isIn(id, group)) };

		/** @type {Row[]} */
		const chain = [expense];
		for (let date = repeat.next; date <= today && chain.length <= MAX; date = nextDate(repeat, date)) {
			const id = repeatId(series, date);
			if (id === expense.id) {
				// Es él mismo: se le ha cambiado la repetición donde aún era el día de antes.
				chain[0] = { ...expense, repeat: { ...repeat, next: nextDate(repeat, date) } };
				continue;
			}
			chain[0] = settled(chain[0]);
			if (known.has(id)) {
				// Ya se apuntó, y la repetición la lleva ese u otro posterior.
				if (chain.length === 1 && repeat.then) return handOver(expense, chain[0]);
				break;
			}
			known.add(id);
			last = {
				...last,
				id,
				date,
				createdAt: Date.now() + chain.length,
				splits: left && chain.length === 1 ? last.splits : splitsOfNext(/** @type {any} */ (last)),
				repeat: passOn(repeat, nextDate(repeat, date))
			};
			chain.unshift(last);
		}
		changes.push({ before: [expense], rows: chain, added: chain.length - 1 });
	}

	for (const step of [catchUp, advance]) {
		for (const expense of expenses) {
			try {
				step(expense);
			} catch (cause) {
				// Una fila mal hecha no deja a los demás grupos sin los suyos.
				console.error('repeat: gasto con datos que no se entienden');
				onBad(cause);
			}
		}
	}
	return changes;
}

/**
 * Devuelve cuántos ha apuntado. Con `date`, como si fuera ese día en todas partes.
 * @param {Config} config @param {string} [date] @param {(cause: unknown) => void} [onBad]
 */
export async function run(config, date, onBad) {
	const db = database(config);
	const [groups, people, members, expenses] = await Promise.all(
		['groups', 'people', 'members', 'expenses'].map((table) => db.all(table))
	);
	const known = new Set(expenses.map((e) => e.id));
	let added = 0;
	for (const change of plan({ groups, people, members, expenses }, date ? () => date : todayIn, onBad)) {
		// Guardar reemplaza la fila entera: si alguien la ha cambiado o borrado mientras tanto, se
		// perdería. Se deja para la próxima vez.
		const now = await Promise.all(change.before.map(({ id }) => db.get('expenses', id)));
		if (!same(now, change.before)) continue;
		await db.put('expenses', ...change.rows.map((row) => (known.has(row.id) ? { ...row, resaved: true } : row)));
		added += change.added;
	}
	return added;
}

/** @param {Request} request @param {Record<string, string | undefined>} env */
export const respond = (request, env) =>
	scheduled(
		'repeat',
		async (config) => {
			/** @type {unknown[]} */
			const bad = [];
			const added = await run(config, undefined, (cause) => bad.push(cause));
			// Con uno basta para enterarse.
			if (bad.length) await report('repeat', bad[0], env);
			return { added };
		},
		request,
		env
	);

/** @param {Request} request */
export const GET = (request) => respond(request, process.env);
