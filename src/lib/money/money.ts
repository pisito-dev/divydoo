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

const SIGNS = /[+\-−×x*÷/]/;

/** «38+12,50» and not just an amount. A sign waiting for its number doesn't count yet. */
export const isSum = (text: string) => /\d\s*[+\-−×x*÷/]\s*[\d.,]/.test(text);

/** An amount, or a sum with them: "12,50", "38+12,50", "4×2,75". Returns null if it isn't valid. */
export function parseMoney(text: string, currency: string): number | null {
	return SIGNS.test(text) ? calculate(text, currency) : parseAmount(text, currency);
}

/** First × and ÷, then + and −. Rounded only at the end. */
function calculate(text: string, currency: string): number | null {
	// "38+", halfway through typing, is still 38.
	const sum = text.replace(/\s/g, '').replace(/[+\-−×x*÷/]$/, '');
	let total = 0;
	for (const [, sign, product] of `+${sum}`.matchAll(/([+\-−])([^+\-−]*)/g)) {
		const [first, ...rest] = product.split(/(?=[×x*÷/])/);
		const amount = parseAmount(first, currency);
		if (amount === null) return null;
		let value = amount;
		for (const factor of rest) {
			// What multiplies isn't money: in 100×1,125 they are decimals, not thousands.
			const number = /^(\d+([.,]\d*)?|[.,]\d+)$/.test(factor.slice(1)) ? Number(factor.slice(1).replace(',', '.')) : NaN;
			value = /[÷/]/.test(factor[0]) ? value / number : value * number;
		}
		total += sign === '+' ? value : -value;
	}
	// 1.005 is stored as 1.00499…: without the noise, it rounds as on paper.
	const rounded = Math.round(Number(total.toPrecision(12)));
	return rounded >= 0 && rounded < 10 ** (MAX_DIGITS + decimalsOf(currency)) ? rounded : null;
}

/** Accepts "12", "12,5", "12.50" and "1.234,50". Returns null if it isn't a valid amount. */
function parseAmount(text: string, currency: string): number | null {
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
	!SIGNS.test(text) && text.replace(/^0+|[.,]\d{0,2}$|\D/g, '').length > MAX_DIGITS ? m.amount_too_big({ digits: MAX_DIGITS }) : hint;
