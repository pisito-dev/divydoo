import { locale } from '../common/locale.svelte';
import { decimalsOf } from './money';

/** A day's rates, relative to the dollar. Stored by api/rates.js. */
export interface DayRates {
	/** YYYY-MM-DD */
	id: string;
	realmId?: string;
	owner?: string;
	/** When those were from. */
	at: number;
	rates: Record<string, number>;
}

/** What was paid, if it was in another currency. The expense's parts are always in the group's. */
export interface Original {
	currency: string;
	/** In the smallest unit of `currency`. */
	amount: number;
	/** How many units of `currency` make one of the group's. */
	rate: number;
	/** Whether someone typed by hand how much it was in the group's currency. */
	manual?: boolean;
	/** The total it corresponds to. */
	total: number;
	/** Only with the exact split: what was typed for each person, in `currency`. */
	splits?: Record<string, number>;
}

/** How many units of `to` make one of `from`. */
export function rateBetween(day: DayRates | undefined, from: string, to: string): number | undefined {
	const [a, b] = [day?.rates[from], day?.rates[to]];
	return a && b ? b / a : undefined;
}

/** `rate` is how many units of `from` make one of `to`. */
export const convert = (amount: number, from: string, to: string, rate: number) =>
	Math.round((amount / 10 ** decimalsOf(from) / rate) * 10 ** decimalsOf(to));

/** The rate that comes out of two amounts. */
export const rateOf = (amount: number, currency: string, total: number, home: string) =>
	amount / 10 ** decimalsOf(currency) / (total / 10 ** decimalsOf(home));

/** "1 EUR = 57.58 EGP". If the number would be very small, the other way round: "1 EUR = 172.40 JPY". */
export function rateText(rate: number, currency: string, home: string): string {
	const [one, other, value] = rate < 0.1 ? [currency, home, 1 / rate] : [home, currency, rate];
	// With "1.07", working it out by hand wouldn't give the same.
	const digits = value < 10 ? 4 : 2;
	const number = new Intl.NumberFormat(locale(), { minimumFractionDigits: 2, maximumFractionDigits: digits }).format(value);
	return `1 ${one} = ${number} ${other}`;
}

/** An old version of the app can change the amount without touching this: it would no longer be valid. */
export const originalOf = (expense: { original?: Original | null }, total: number) =>
	expense.original?.total === total ? expense.original : undefined;
