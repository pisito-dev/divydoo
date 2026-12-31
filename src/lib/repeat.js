/**
 * Cada cuánto se repite un gasto. Lo usan la app y api/repeat.js, que corre en el servidor:
 * por eso es JavaScript y no importa nada.
 */

/** @typedef {'day' | 'week' | 'month' | 'year'} Unit */
/**
 * `day` es el día del mes (1-31), o de la semana (1 lunes, 7 domingo) si va por semanas.
 * @typedef {{ every: number, unit: Unit, day: number }} Rule
 */
/** Lo que se puede cambiar solo para los siguientes, sin tocar el que ya está apuntado. */
/** @typedef {{ paidBy: string, splitMode: 'equal' | 'shares' | 'exact', splits: Record<string, number>, shares?: Record<string, number> }} Money */
/**
 * `next` es la fecha del siguiente, AAAA-MM-DD. `then`, lo que cambia a partir de ese: sirve
 * cuando sube el alquiler o cuando deja el grupo quien pagaba. `zone`, la zona horaria de quien lo
 * puso, que decide cuándo empieza ese día; sin ella, la de España.
 * @typedef {Rule & { next: string, then?: Partial<Money>, zone?: string }} Repeat
 */
/**
 * Lo que se ha cambiado para los siguientes. Sin conexión puede llegar cuando ya se ha apuntado alguno,
 * y entonces api/repeat.js se lo pasa. `was` es cómo eran: a uno que alguien ha tocado no se le cambia.
 * `stop`, que ya no se repite.
 * @typedef {{ was: Money[], now: Money } | { stop: true }} ForNext
 */

const MAX_EVERY = 99;
const DAY = 86_400_000;

/** @param {string} date */
const parse = (date) => new Date(`${date}T12:00Z`);
/** @param {Date} date */
const format = (date) => date.toISOString().slice(0, 10);

/** 1 lunes, 7 domingo. @param {string} date */
export const weekday = (date) => parse(date).getUTCDay() || 7;

/** El que sale puesto: el mismo día que el gasto. @param {string} date @param {Unit} unit */
export const defaultDay = (date, unit) => (unit === 'week' ? weekday(date) : Number(date.slice(8)));

/**
 * El siguiente a partir de una fecha: uno por periodo, aunque ese día quede cerca. Si el mes
 * es más corto, el último día. No se arrastra: del 31 pasa al 28 de febrero y al 31 de marzo.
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

/** El primero que cae después de `after`. @param {Rule} rule @param {string} date @param {string} after */
export function firstDate(rule, date, after) {
	// Con un año a medio escribir (0002) habría que dar cientos de miles de pasos: se salta.
	const days = rule.unit === 'day' ? rule.every : rule.unit === 'week' ? rule.every * 7 : 0;
	const skip = days ? Math.floor((parse(after).getTime() - parse(date).getTime()) / DAY / days) - 1 : 0;
	let next = nextDate(rule, skip > 0 ? format(new Date(parse(date).getTime() + skip * days * DAY)) : date);
	while (next <= after) next = nextDate(rule, next);
	return next;
}

/** Los que habrían salido desde `date` hasta `until`. Si son más de un año de días, ninguno. @param {Rule} rule @param {string} date @param {string} until */
export function missingDates(rule, date, until) {
	const dates = [];
	for (let next = nextDate(rule, date); next <= until; next = nextDate(rule, next)) {
		if (dates.length === 366) return [];
		dates.push(next);
	}
	return dates;
}

/** El id sale de la serie y la fecha: así no se apunta dos veces. @param {string} series @param {string} date */
export const repeatId = (series, date) => `${series}-${date}`;

/**
 * El reparto del siguiente. El céntimo que sobra no le toca siempre a la misma persona.
 * @param {{ splitMode?: string, splits: Record<string, number> }} expense @returns {Record<string, number>}
 */
export function splitsOfNext({ splitMode, splits }) {
	if (splitMode !== 'equal') return splits;
	const ids = Object.keys(splits).sort();
	return Object.fromEntries(ids.map((id, i) => [id, splits[ids[(i + ids.length - 1) % ids.length]]]));
}

/** @typedef {{ splitMode?: string, splits: Record<string, number>, shares?: Record<string, number> }} Split */
/**
 * El mismo total, repartido entre quienes siguen: a partes iguales, según sus partes o, si el
 * reparto era exacto, en la misma proporción que tenían. Sin nadie que siga, null.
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
	// Los céntimos que sobran, de uno en uno, a quien más cerca se ha quedado del siguiente.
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
 * Cómo será el siguiente. De `then` solo se coge lo que toca: lo escribe la app de cualquiera.
 * `resaved` y `forNext` son del que se copia, no del nuevo.
 * @template {Money & { repeat?: { then?: Partial<Money> } | null, resaved?: boolean, forNext?: ForNext | null }} T @param {T} expense @returns {T}
 */
export function nextOf({ resaved: _, forNext: __, ...rest }) {
	const expense = /** @type {T} */ (rest);
	const { paidBy, splitMode, splits, shares } = { ...expense, ...expense.repeat?.then };
	return { ...expense, paidBy, splitMode, splits, ...(shares ? { shares } : {}) };
}

/** La repetición que hereda el siguiente: lo de `then` ya se ha aplicado. @param {Repeat} repeat @param {string} next @returns {Repeat} */
export const passOn = ({ every, unit, day, zone }, next) => ({ every, unit, day, ...(zone ? { zone } : {}), next });

/** @param {Record<string, number>} splits */
const people = (splits) => Object.keys(splits).filter((id) => splits[id]).sort().join();
/** @param {Record<string, number>} splits */
const total = (splits) => Object.values(splits).reduce((sum, part) => sum + part, 0);

/** Solo lo que dice quién paga y cómo se reparte. @param {Money} money @returns {Money} */
export const moneyOf = ({ paidBy, splitMode, splits, shares }) => ({
	paidBy,
	splitMode,
	splits,
	...(splitMode === 'shares' ? { shares: { ...shares } } : {})
});

/** Si se paga y se reparte igual. @param {Money} a @param {Money} b */
export const sameMoney = (a, b) => a.paidBy === b.paidBy && sameSplit(a, b);

/**
 * Si se reparte igual. A quién le toca el céntimo que sobra no cuenta.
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
 * Por qué no se pueden apuntar más, si se ha ido gente: `payer`, no está quien paga; `alone`, no
 * queda nadie con quien compartirlo. La app lo enseña en la lista: nada se para sin que se vea.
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
