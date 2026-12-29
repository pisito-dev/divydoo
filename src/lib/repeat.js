/**
 * Cada cuánto se repite un gasto. Lo usan la app y api/repeat.js, que corre en el servidor:
 * por eso es JavaScript y no importa nada.
 */

/** @typedef {'day' | 'week' | 'month' | 'year'} Unit */
/**
 * `day` es el día del mes (1-31), o de la semana (1 lunes, 7 domingo) si va por semanas.
 * @typedef {{ every: number, unit: Unit, day: number }} Rule
 */
/** `next` es la fecha del siguiente, AAAA-MM-DD. @typedef {Rule & { next: string }} Repeat */

export const MAX_EVERY = 99;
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
	let next = nextDate(rule, date);
	while (next <= after) next = nextDate(rule, next);
	return next;
}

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
