/** What's typed under "Repeat", and how it becomes what's saved. */
import type { Expense } from '../db';
import { today } from '../common/dates';
import { defaultDay, firstDate, isRule, moneyOf, nextOf, sameMoney, type ForNext, type Money, type Repeat, type Rule, type Unit } from './repeat.js';

/** `every` is text because it's typed by hand. */
export interface RepeatDraft {
	on: boolean;
	every: string;
	unit: Unit;
	/** Empty until chosen: meanwhile, it follows the expense's date. */
	day?: number;
	/** Also add the ones that would have come out between the expense's date and today. */
	fill?: boolean;
	/** What changes only in the following ones. */
	then?: Partial<Money>;
}
export const draftOf = (repeat?: Repeat | null): RepeatDraft =>
	repeat
		? { on: true, every: String(repeat.every), unit: repeat.unit, day: repeat.day, then: repeat.then }
		: { on: false, every: '1', unit: 'month' };

/** Undefined if what's typed isn't valid. */
export function ruleOf({ every, unit, day }: RepeatDraft, fallback: number): Rule | undefined {
	const rule = { every: /^\d+$/.test(every.trim()) ? Number(every) : 0, unit, day: day ?? fallback };
	return isRule(rule) ? rule : undefined;
}
const sameRule = (a?: Rule | null, b?: Rule | null) =>
	a?.every === b?.every && a?.unit === b?.unit && a?.day === b?.day;

/** The repetition of an expense with that date. Undefined if it's off or what's typed isn't valid. */
export function repeatOf(draft: RepeatDraft, date: string, saved?: Repeat | null): Repeat | undefined {
	const rule = draft.on ? ruleOf(draft, defaultDay(date, draft.unit)) : undefined;
	if (!rule) return undefined;
	const kept = saved && sameRule(rule, saved) ? saved : undefined;
	// The day starts when it starts for whoever sets it, wherever they are.
	const zone = kept ? kept.zone : Intl.DateTimeFormat().resolvedOptions().timeZone;
	return {
		...rule,
		...(zone ? { zone } : {}),
		...(draft.then ? { then: draft.then } : {}),
		// If the date is moved past the next one, that one is no longer due.
		next: kept && kept.next > date ? kept.next : firstDate(rule, date, today())
	};
}

/** What has to be saved. Only if it has changed: while editing, the server may have already added the next one. */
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

/** How many changes in a row are remembered. Once one is added, it starts over. */
const REMEMBERED = 5;

/** What has to be saved for the following ones of a repeating expense. `now` is what they'll be like; without it, they haven't changed. */
export function forNextOf(expense: Expense, repeats: boolean, now?: Money): { forNext?: ForNext | null } {
	const { repeat, forNext } = expense;
	if (!repeat) return forNext ? { forNext: null } : {};
	if (!repeats) return { forNext: { stop: true } };
	const was = moneyOf(nextOf(expense));
	if (!now || sameMoney(now, was)) return {};
	const before = forNext && 'was' in forNext ? forNext.was : [];
	return { forNext: { was: [...before, was].slice(-REMEMBERED), now: moneyOf(now) } };
}
