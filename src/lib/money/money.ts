import { m } from '../paraglide/messages.js';
import { decimalMark, locale } from '../common/locale.svelte';
import { decimalsOf } from './decimals.js';
import { MAX_DIGITS } from '../common/limits';

/** All money is stored as integers, in the currency's smallest unit (cents in EUR). */

export { decimalsOf };

export function formatMoney(minor: number, currency: string): string {
	const d = decimalsOf(currency);
	return new Intl.NumberFormat(locale(), {
		style: 'currency',
		currency,
		minimumFractionDigits: d,
		maximumFractionDigits: d
	}).format(minor / 10 ** d);
}

/** To fill in a text field: 1250 -> "12,50" or "12.50", depending on the language */
export function toInput(minor: number, currency: string): string {
	const d = decimalsOf(currency);
	return (minor / 10 ** d).toFixed(d).replace('.', decimalMark());
}

/** Accepts "12", "12,5", "12.50" and "1.234,50". Returns null if it isn't a valid amount. */
export function parseMoney(text: string, currency: string): number | null {
	const d = decimalsOf(currency);
	// "12," and ",50": understood just the same.
	const clean = text.replace(/\s/g, '').replace(/^(\d+)[.,]$/, '$1').replace(/^(?=[.,]\d+$)/, '0');
	let whole: string;
	let fraction = '';

	// With three decimals, those in "1,250" are decimals and not thousands.
	const fractional = d === 3 && /^\d+[.,]\d{3}$/.test(clean);
	if (!fractional && (/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(clean) || /^[1-9]\d{0,2}(?:,\d{3})+$/.test(clean))) {
		whole = clean.replace(/[.,]/g, ''); // only thousands separators
	} else {
		const match = /^(\d+|[1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d{0,2}(?:,\d{3})+)(?:([.,])(\d+))?$/.exec(clean);
		if (!match) return null;
		if (match[2] && match[1].includes(match[2])) return null;
		whole = match[1].replace(/[.,]/g, '');
		fraction = match[3] ?? '';
	}
	if (fraction.length > d) return null;
	if (whole.replace(/^0+/, '').length > MAX_DIGITS) return null;
	const value = Number(whole + fraction.padEnd(d, '0'));
	return Number.isSafeInteger(value) ? value : null;
}

/** What to say about an invalid amount in that currency. `hint` is what's asked for when it isn't for being too big. */
export const amountProblem = (text: string, currency: string, hint = m.amount_hint({ example: toInput(1250, currency) })) =>
	text.replace(/^0+|[.,]\d{0,2}$|\D/g, '').length > MAX_DIGITS ? m.amount_too_big({ digits: MAX_DIGITS }) : hint;
