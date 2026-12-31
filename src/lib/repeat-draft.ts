/** Lo que se escribe en «Se repite», y cómo pasa a ser lo que se guarda. */
import type { Expense } from './db';
import { today } from './dates';
import { defaultDay, firstDate, isRule, moneyOf, nextOf, sameMoney, type ForNext, type Money, type Repeat, type Rule, type Unit } from './repeat.js';

/** `every` es texto porque se escribe a mano. */
export interface RepeatDraft {
	on: boolean;
	every: string;
	unit: Unit;
	/** Vacío hasta que se elige: mientras tanto, sigue a la fecha del gasto. */
	day?: number;
	/** Apuntar también los que habrían salido desde la fecha del gasto hasta hoy. */
	fill?: boolean;
	/** Lo que cambia solo en los siguientes. */
	then?: Partial<Money>;
}
export const draftOf = (repeat?: Repeat | null): RepeatDraft =>
	repeat
		? { on: true, every: String(repeat.every), unit: repeat.unit, day: repeat.day, then: repeat.then }
		: { on: false, every: '1', unit: 'month' };

/** Undefined si lo escrito no vale. */
export function ruleOf({ every, unit, day }: RepeatDraft, fallback: number): Rule | undefined {
	const rule = { every: /^\d+$/.test(every.trim()) ? Number(every) : 0, unit, day: day ?? fallback };
	return isRule(rule) ? rule : undefined;
}
const sameRule = (a?: Rule | null, b?: Rule | null) =>
	a?.every === b?.every && a?.unit === b?.unit && a?.day === b?.day;

/** La repetición de un gasto de esa fecha. Undefined si está apagada o lo escrito no vale. */
export function repeatOf(draft: RepeatDraft, date: string, saved?: Repeat | null): Repeat | undefined {
	const rule = draft.on ? ruleOf(draft, defaultDay(date, draft.unit)) : undefined;
	if (!rule) return undefined;
	const kept = saved && sameRule(rule, saved) ? saved : undefined;
	// El día empieza cuando empieza para quien lo pone, esté donde esté.
	const zone = kept ? kept.zone : Intl.DateTimeFormat().resolvedOptions().timeZone;
	return {
		...rule,
		...(zone ? { zone } : {}),
		...(draft.then ? { then: draft.then } : {}),
		// Si se retrasa la fecha más allá del siguiente, ese ya no toca.
		next: kept && kept.next > date ? kept.next : firstDate(rule, date, today())
	};
}

/** Lo que hay que guardar. Solo si ha cambiado: mientras se edita, el servidor puede haber apuntado ya el siguiente. */
export function repeatChange(
	repeat?: Repeat,
	saved?: Repeat | null,
	series?: string
): { repeat?: Repeat | null; series?: string } {
	if (!repeat) return saved ? { repeat: null } : {};
	const { then, ...rest } = repeat;
	const same = JSON.stringify(then) === JSON.stringify(saved?.then);
	if (same && sameRule(repeat, saved) && repeat.next === saved?.next) return {};
	return { repeat: then ? { ...rest, then } : rest, series: (saved && series) || crypto.randomUUID() };
}

/** Los cambios seguidos que se recuerdan. Con uno apuntado se empieza de nuevo. */
const REMEMBERED = 5;

/** Lo que hay que guardar para los siguientes de un gasto que se repetía. `now` es cómo serán; sin él, no han cambiado. */
export function forNextOf(expense: Expense, repeats: boolean, now?: Money): { forNext?: ForNext | null } {
	const { repeat, forNext } = expense;
	if (!repeat) return forNext ? { forNext: null } : {};
	if (!repeats) return { forNext: { stop: true } };
	const was = moneyOf(nextOf(expense));
	if (!now || sameMoney(now, was)) return {};
	const before = forNext && 'was' in forNext ? forNext.was : [];
	return { forNext: { was: [...before, was].slice(-REMEMBERED), now: moneyOf(now) } };
}
