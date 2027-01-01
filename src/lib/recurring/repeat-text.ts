import { totalOf } from '../money/balances';
import type { Person } from '../db';
import { locale, perLanguage } from '../common/locale.svelte';
import { formatMoney } from '../money/money';
import { m } from '../paraglide/messages.js';
import { nameIn } from '../people/people';
import { nextOf, sameMoney, weekday, type Money, type Repeat, type Rule, type Unit } from './repeat.js';

const every = { day: m.every_day, week: m.every_week, month: m.every_month, year: m.every_year };
const unit = { day: m.unit_day, week: m.unit_week, month: m.unit_month, year: m.unit_year };
export const units = Object.keys(unit) as Unit[];
/** "month" or "months" */
export const unitName = (name: Unit, count: number) => unit[name]({ count });
/** Monday to Sunday. 1 January 2024 was a Monday. */
export const weekdays = perLanguage(() =>
	Array.from({ length: 7 }, (_, i) => new Date(2024, 0, i + 1, 12).toLocaleDateString(locale(), { weekday: 'long' }))
);

/** "every month", "every 2 weeks" */
export const everyText = (rule: Rule) => every[rule.unit]({ count: rule.every });

/** What the lists show when the next one can't be added. */
export const stoppedText = { payer: m.repeat_no_payer, alone: m.repeat_stopped };

/** "The next one will be added on its own on Friday 8 January." With the year if it's over a year away. */
export function nextText({ next, unit, day }: Repeat, today: string): string {
	const far = Number(next.slice(0, 4)) - Number(today.slice(0, 4)) > 1 || (next.slice(0, 4) !== today.slice(0, 4) && next.slice(5) >= today.slice(5));
	const date = new Date(`${next}T12:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', ...(far ? { year: 'numeric' } : {}) });
	const full = unit === 'week' ? m.repeat_weekday_date({ weekday: weekdays()[weekday(next) - 1], date }) : date;
	return unit === 'month' && day > 28 ? m.repeat_next_short_months({ date: full }) : m.repeat_next({ date: full });
}

/** How the following ones will differ: "€950.00, Mati pays". Empty if they'll be the same. */
export function changeText(now: Money, repeat: Repeat | undefined, currency: string, people: Person[]): string {
	if (!repeat?.then) return '';
	const next = nextOf({ ...now, repeat });
	if (sameMoney(now, next)) return '';
	const total = totalOf(next.splits);
	const payerLeft = people.some((p) => p.id === now.paidBy && p.leftAt);
	const said = [
		total !== totalOf(now.splits) && formatMoney(total, currency),
		next.paidBy !== now.paidBy && !payerLeft && m.repeat_change_payer({ name: nameIn(people, next.paidBy) })
	].filter(Boolean);
	if (!said.length && !payerLeft) said.push(m.repeat_change_split());
	return said.join(', ');
}
