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
