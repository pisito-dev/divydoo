/**
 * Adds the repeating expenses. Vercel calls it every hour (vercel.json), so they show up even if nobody opens the
 * app. Locally: `npm run repeat`.
 *
 * The one repeating is always the last in the series. When the next one is added, which is a copy, it hands the
 * repetition over. Vercel may skip a run or call twice: that's why everything missing gets added, and the id comes
 * from the series and the date, so as not to add it twice.
 */
import { firstDate, isForNext, isRepeat, moneyOf, nextDate, nextOf, passOn, repeatId, sameMoney, splitAmong, splitsOfNext, stoppedBy } from '../src/lib/recurring/repeat.js';
import { same } from '../src/lib/common/same.js';
import { database, normalize, realmOf } from './_dexie.js';
import { report } from './_failures.js';
import { scheduled } from './_http.js';

/** @typedef {import('./_dexie.js').Config} Config */
/** @typedef {import('./_dexie.js').Row} Row */

/** Per expense and run. If more are missing, they continue in the next one. */
const MAX = 60;

const SPAIN = 'Europe/Madrid';

/** Which day it is in that time zone. If it doesn't exist, Spain's. @param {unknown} [zone] @returns {string} */
export function todayIn(zone = SPAIN) {
	try {
		return new Intl.DateTimeFormat('en-CA', { timeZone: String(zone) }).format(new Date());
	} catch {
		return todayIn();
	}
}

/**
 * What has to be saved for each expense: `rows`, with the new ones first in case it's cut short, and `before`, how
 * the changed ones were, to check right before saving that nobody has touched them.
 * @param {{ groups: Row[], people: Row[], members: Row[], expenses: Row[] }} data
 * @param {(zone?: string) => string} todayIn
 * @param {(cause: unknown) => void} [onBad] for each expense that makes no sense
 * @returns {{ before: Row[], rows: Row[], added: number }[]}
 */
export function plan({ groups, people, members, expenses }, todayIn, onBad = () => {}) {
	const groupOf = new Map(groups.map((g) => [g.id, g]));
	const known = new Set(expenses.map((e) => e.id));
	/** @type {{ before: Row[], rows: Row[], added: number }[]} */
	const changes = [];
	/** The series that have just been given a change: everything else waits for the next run. */
	const busy = new Set();

	/** Same as `hasLeft` in src/lib/people/people.ts. @param {string} id @param {Row} group */
	const isIn = (id, group) => {
		const person = people.find((p) => p.id === id && p.groupId === group.id);
		if (!person || person.leftAt) return false;
		const email = normalize(person.email);
		const inside = members.filter((m) => m.realmId === realmOf(group.id)).map((m) => normalize(m.email));
		return !email || !inside.length || inside.includes(email);
	};

	/**
	 * The following ones were changed offline on an expense that no longer carries the repetition: the change goes
	 * to the one that does.
	 * @param {Row} expense @param {Row} stopped the same one, no longer repeating
	 */
	function handOver(expense, stopped) {
		const heir = expenses.find((e) => e.repeat && e.series === expense.series && e.groupId === expense.groupId && e.id !== expense.id);
		if (heir) changes.push({ before: [heir, expense], rows: [{ ...heir, repeat: { ...heir.repeat, then: expense.repeat.then } }, stopped], added: 0 });
		else changes.push({ before: [expense], rows: [stopped], added: 0 });
	}

	/**
	 * What was changed for the following ones arrived after some had already been added: it's passed on to the
	 * ones nobody has touched and to the one carrying the repetition. The ones already added are not deleted.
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
		// If there are none, the next one will already come out right.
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
	 * The repetition of `row`, the one carrying it, which has ended up as `changed`.
	 * @param {Row} expense @param {Row} row @param {any} changed @param {(row: any) => boolean} untouched @param {any} money
	 */
	function repeatAfter({ repeat }, row, changed, untouched, money) {
		const next = moneyOf(nextOf(/** @type {any} */ (row)));
		const following = untouched(next) ? money : next;
		const { then: _, ...rule } = row.repeat;
		// How often has changed too.
		const moved = isRepeat(repeat) && ['every', 'unit', 'day'].some((key) => /** @type {any} */ (repeat)[key] !== rule[key]);
		const kept = moved ? passOn(repeat, firstDate(repeat, row.date, todayIn(repeat.zone))) : rule;
		return sameMoney(following, changed) ? kept : { ...kept, then: following };
	}

	/**
	 * How often was changed offline on an expense that had already handed the repetition over: on arrival there are
	 * two repeating, and everything would be added twice. Only the last one goes on, with what was changed.
	 * @param {Row} expense
	 */
	function onlyOne(expense) {
		const { repeat, series } = expense;
		if (!isRepeat(repeat) || !series || busy.has(series)) return;
		const group = groupOf.get(expense.groupId);
		if (!group || group.archivedAt || group.realmId !== expense.realmId) return;
		const heir = expenses
			.filter((e) => e.series === series && e.groupId === expense.groupId && isRepeat(e.repeat))
			.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))[0];
		if (heir.id === expense.id) return;
		busy.add(series);
		const moved = ['every', 'unit', 'day'].some((key) => /** @type {any} */ (repeat)[key] !== heir.repeat[key]);
		const then = repeat.then ?? heir.repeat.then;
		const rule = moved ? passOn(repeat, firstDate(repeat, heir.date, todayIn(repeat.zone))) : heir.repeat;
		const changed = { ...heir, repeat: { ...rule, ...(then ? { then } : {}) } };
		changes.push({ before: [heir, expense], rows: [...(same(changed, heir) ? [] : [changed]), settled(expense)], added: 0 });
	}

	/** No longer carries the repetition. @param {Row} expense @returns {Row} */
	function settled({ forNext: _, ...expense }) {
		return /** @type {Row} */ ({ ...expense, repeat: null });
	}

	/** @param {Row} expense */
	function advance(expense) {
		const { repeat, series } = expense;
		// Written by the app of anyone in the group: nothing is taken for granted here.
		if (!isRepeat(repeat) || !series || busy.has(series)) return;
		const today = todayIn(repeat.zone);
		if (repeat.next > today) return;
		const group = groupOf.get(expense.groupId);
		if (!group || group.realmId !== expense.realmId) return;

		// Without whoever paid it, there's no telling who pays: it waits, and once someone else is picked,
		// the missing ones get added.
		const stopped = stoppedBy(/** @type {any} */ (expense), (id) => isIn(id, group));
		if (stopped === 'payer' && !group.archivedAt) return;
		if (stopped || group.archivedAt) {
			// Skipped: if people come back or the group is restored, the ones in between aren't added all at once.
			const next = firstDate(repeat, repeat.next, today);
			changes.push({ before: [expense], rows: [{ ...expense, repeat: { ...repeat, next } }], added: 0 });
			return;
		}
		// Whoever is gone isn't charged any more: those who stay pay for it.
		/** @type {Row} */
		let last = nextOf(/** @type {any} */ (expense));
		const left = Object.keys(last.splits).some((id) => last.splits[id] && !isIn(id, group));
		if (left) last = { ...last, ...splitAmong(/** @type {any} */ (last), (id) => isIn(id, group)) };

		/** @type {Row[]} */
		const chain = [expense];
		for (let date = repeat.next; date <= today && chain.length <= MAX; date = nextDate(repeat, date)) {
			const id = repeatId(series, date);
			if (id === expense.id) {
				// It's the expense itself: its repetition was changed somewhere still on the previous day.
				chain[0] = { ...expense, repeat: { ...repeat, next: nextDate(repeat, date) } };
				continue;
			}
			chain[0] = settled(chain[0]);
			if (known.has(id)) {
				// Already added, and that one or a later one carries the repetition.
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

	for (const step of [catchUp, onlyOne, advance]) {
		for (const expense of expenses) {
			try {
				step(expense);
			} catch (cause) {
				// One malformed row doesn't leave the other groups without theirs.
				console.error('repeat: expense with data that makes no sense');
				onBad(cause);
			}
		}
	}
	return changes;
}

/**
 * Returns how many it added. With `date`, as if it were that day everywhere.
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
		// Saving replaces the whole row: if someone changed or deleted it in the meantime, that would
		// be lost. It's left for the next run.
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
			// One is enough to find out.
			if (bad.length) await report('repeat', bad[0], env);
			return { added };
		},
		request,
		env
	);

/** @param {Request} request */
export const GET = (request) => respond(request, process.env);
