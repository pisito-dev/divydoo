/**
 * How often an expense repeats. Used by the app and by api/repeat.js, which runs on the server: that's why it's
 * JavaScript and imports nothing.
 */

/** @typedef {'day' | 'week' | 'month' | 'year'} Unit */
/**
 * `day` is the day of the month (1-31), or of the week (1 Monday, 7 Sunday) if it goes by weeks.
 * @typedef {{ every: number, unit: Unit, day: number }} Rule
 */
/** What can be changed only for the following ones, without touching the one already added. */
/** @typedef {{ paidBy: string, splitMode: 'equal' | 'shares' | 'exact', splits: Record<string, number>, shares?: Record<string, number> }} Money */
/**
 * `next` is the next one's date, YYYY-MM-DD. `then`, what changes from that one on: useful when the rent goes up
 * or when whoever was paying leaves the group. `zone`, the time zone of whoever set it, which decides when that
 * day starts; without it, Spain's.
 * @typedef {Rule & { next: string, then?: Partial<Money>, zone?: string }} Repeat
 */
/**
 * What has been changed for the following ones. Offline it may arrive once some have already been added, and then
 * api/repeat.js passes it on to them. `was` is what they were like: one that somebody has touched isn't changed.
 * `stop`, it no longer repeats.
 * @typedef {{ was: Money[], now: Money } | { stop: true }} ForNext
 */

const MAX_EVERY = 99;
const DAY = 86_400_000;

/** @param {string} date */
const parse = (date) => new Date(`${date}T12:00Z`);
/** @param {Date} date */
const format = (date) => date.toISOString().slice(0, 10);

/** 1 Monday, 7 Sunday. @param {string} date */
export const weekday = (date) => parse(date).getUTCDay() || 7;

/** The preselected one: the same day as the expense. @param {string} date @param {Unit} unit */
export const defaultDay = (date, unit) => (unit === 'week' ? weekday(date) : Number(date.slice(8)));

/**
 * The next one after a date: one per period, even if that day is close. If the month is shorter, its last day. It
 * doesn't drag on: from the 31st it goes to 28 February and to 31 March.
 * @param {Rule} rule @param {string} date @returns {string}
 */
export function nextDate({ every, unit, day }, date) {
	const from = parse(date);
	if (unit === 'day') return format(new Date(from.getTime() + every * DAY));
	if (unit === 'week') return format(new Date(from.getTime() + (every * 7 + day - weekday(date)) * DAY));
	const months = unit === 'year' ? every * 12 : every;
	const last = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months + 1, 0, 12));
	last.setUTCDate(Math.min(day, last.getUTCDate()));
	return format(last);
}

/** The first one falling after `after`. @param {Rule} rule @param {string} date @param {string} after */
export function firstDate(rule, date, after) {
	// With a half-typed year (0002) it would take hundreds of thousands of steps: it's skipped.
	const days = rule.unit === 'day' ? rule.every : rule.unit === 'week' ? rule.every * 7 : 0;
	const skip = days ? Math.floor((parse(after).getTime() - parse(date).getTime()) / DAY / days) - 1 : 0;
	let next = nextDate(rule, skip > 0 ? format(new Date(parse(date).getTime() + skip * days * DAY)) : date);
	while (next <= after) next = nextDate(rule, next);
	return next;
}

/** The ones that would have come out from `date` to `until`. If there are more than a year's worth of days, none. @param {Rule} rule @param {string} date @param {string} until */
export function missingDates(rule, date, until) {
	const dates = [];
	for (let next = nextDate(rule, date); next <= until; next = nextDate(rule, next)) {
		if (dates.length === 366) return [];
		dates.push(next);
	}
	return dates;
}

/** The id comes from the series and the date: that way it isn't added twice. @param {string} series @param {string} date */
export const repeatId = (series, date) => `${series}-${date}`;

/**
 * The next one's split. The leftover cent doesn't always go to the same person.
 * @param {{ splitMode?: string, splits: Record<string, number> }} expense @returns {Record<string, number>}
 */
export function splitsOfNext({ splitMode, splits }) {
	if (splitMode !== 'equal') return splits;
	const ids = Object.keys(splits).sort();
	return Object.fromEntries(ids.map((id, i) => [id, splits[ids[(i + ids.length - 1) % ids.length]]]));
}

/** @typedef {{ splitMode?: string, splits: Record<string, number>, shares?: Record<string, number> }} Split */
/**
 * The same total, split among those who stay: evenly, by their shares or, if the split was exact, in the same
 * proportion they had. With nobody staying, null.
 * @param {Split} expense @param {(id: string) => boolean} stays
 * @returns {Pick<Split, 'splits' | 'shares'> | null}
 */
export function splitAmong({ splitMode, splits, shares }, stays) {
	const ids = Object.keys(splits).filter((id) => splits[id] && stays(id)).sort();
	if (!ids.length) return null;
	/** @param {string} id */
	const weight = (id) => (splitMode === 'equal' ? 1 : splitMode === 'shares' ? shares?.[id] || 1 : splits[id]);
	const whole = total(splits);
	const all = ids.reduce((sum, id) => sum + weight(id), 0);
	const parts = ids.map((id) => Math.floor((whole * weight(id)) / all));
	// The leftover cents, one by one, to whoever came closest to the next one.
	const extra = whole - parts.reduce((sum, part) => sum + part, 0);
	ids
		.map((id, i) => ({ i, rest: (whole * weight(id)) % all }))
		.sort((a, b) => b.rest - a.rest)
		.slice(0, extra)
		.forEach(({ i }) => parts[i]++);
	return {
		splits: Object.fromEntries(ids.map((id, i) => [id, parts[i]])),
		...(splitMode === 'shares' && shares ? { shares: Object.fromEntries(ids.map((id) => [id, shares[id]])) } : {})
	};
}

/**
 * What the next one will be like. Only what's due is taken from `then`: anyone's app writes it. `resaved` and
 * `forNext` belong to the one being copied, not to the new one.
 * @template {Money & { repeat?: { then?: Partial<Money> } | null, resaved?: boolean, forNext?: ForNext | null }} T @param {T} expense @returns {T}
 */
export function nextOf({ resaved: _, forNext: __, ...rest }) {
	const expense = /** @type {T} */ (rest);
	const { paidBy, splitMode, splits, shares } = { ...expense, ...expense.repeat?.then };
	return { ...expense, paidBy, splitMode, splits, ...(shares ? { shares } : {}) };
}

/** The repetition the next one inherits: what was in `then` has already been applied. @param {Repeat} repeat @param {string} next @returns {Repeat} */
export const passOn = ({ every, unit, day, zone }, next) => ({ every, unit, day, ...(zone ? { zone } : {}), next });

/** @param {Record<string, number>} splits */
const people = (splits) => Object.keys(splits).filter((id) => splits[id]).sort().join();
/** @param {Record<string, number>} splits */
const total = (splits) => Object.values(splits).reduce((sum, part) => sum + part, 0);

/** Only what says who pays and how it's split. @param {Money} money @returns {Money} */
export const moneyOf = ({ paidBy, splitMode, splits, shares }) => ({
	paidBy,
	splitMode,
	splits,
	...(splitMode === 'shares' ? { shares: { ...shares } } : {})
});

/** Whether it's paid and split the same way. @param {Money} a @param {Money} b */
export const sameMoney = (a, b) => a.paidBy === b.paidBy && sameSplit(a, b);

/**
 * Whether it's split the same way. Who gets the leftover cent doesn't count.
 * @param {Omit<Money, 'paidBy'>} a @param {Omit<Money, 'paidBy'>} b
 */
export function sameSplit(a, b) {
	if (a.splitMode !== b.splitMode || total(a.splits) !== total(b.splits)) return false;
	if (people(a.splits) !== people(b.splits)) return false;
	if (a.splitMode === 'equal') return true;
	const [x, y] = a.splitMode === 'shares' ? [a.shares ?? {}, b.shares ?? {}] : [a.splits, b.splits];
	return Object.keys({ ...x, ...y }).every((id) => (x[id] || 0) === (y[id] || 0));
}

/**
 * Why no more can be added, if people have left: `payer`, whoever pays is gone; `alone`, there's nobody left to
 * share it with. The app shows it in the list: nothing stops without it being seen.
 * @param {Money & { repeat?: { then?: Partial<Money> } | null }} expense
 * @param {(id: string) => boolean} isIn @returns {'payer' | 'alone' | undefined}
 */
export function stoppedBy(expense, isIn) {
	const { paidBy, splits } = nextOf(expense);
	if (!isIn(paidBy)) return 'payer';
	const ids = Object.keys(splits).filter((id) => splits[id]);
	const stay = ids.filter(isIn);
	return stay.length < ids.length && stay.every((id) => id === paidBy) ? 'alone' : undefined;
}

/** @param {any} money @returns {money is Money} */
const isMoney = (money) =>
	typeof money?.paidBy === 'string' &&
	['equal', 'shares', 'exact'].includes(money.splitMode) &&
	Object.keys(money.splits ?? {}).length > 0 &&
	Object.values(money.splits).every((part) => Number.isInteger(part) && part >= 0);

/** @param {any} change @returns {change is ForNext} */
export const isForNext = (change) => change?.stop === true || (isMoney(change?.now) && Array.isArray(change.was) && change.was.every(isMoney));

/** @param {any} rule @returns {rule is Rule} */
export const isRule = (rule) =>
	['day', 'week', 'month', 'year'].includes(rule?.unit) &&
	Number.isInteger(rule.every) &&
	rule.every >= 1 &&
	rule.every <= MAX_EVERY &&
	Number.isInteger(rule.day) &&
	rule.day >= 1 &&
	rule.day <= (rule.unit === 'week' ? 7 : 31);

/** @param {any} repeat @returns {repeat is Repeat} */
export const isRepeat = (repeat) => isRule(repeat) && /^\d{4}-\d\d-\d\d$/.test(/** @type {any} */ (repeat).next);
