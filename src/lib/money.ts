import { m } from './paraglide/messages.js';
import { decimalMark, locale } from './locale.svelte';
import { MAX_DIGITS } from './limits';

/** Todo el dinero se guarda en enteros, en la unidad mínima de la moneda (céntimos en EUR). */

/**
 * Van fijos: cada navegador tiene los suyos (la rupia pakistaní, 0 o 2) y el mismo importe se
 * vería 100 veces mayor en otro móvil. No se pueden cambiar en una moneda que ya se use.
 */
const decimals = new Map([
	...'AFN ALL BIF CLP COP DJF GNF HUF IDR IQD IRR ISK JPY KMF KPW KRW LAK LBP MGA MMK PYG RWF SOS SYP UGX VND VUV XAF XOF XPF YER'
		.split(' ')
		.map((code) => [code, 0] as const),
	...'BHD JOD KWD LYD OMR TND'.split(' ').map((code) => [code, 3] as const)
]);

export const decimalsOf = (currency: string) => decimals.get(currency) ?? 2;

export function formatMoney(minor: number, currency: string): string {
	const d = decimalsOf(currency);
	return new Intl.NumberFormat(locale(), {
		style: 'currency',
		currency,
		minimumFractionDigits: d,
		maximumFractionDigits: d
	}).format(minor / 10 ** d);
}

/** Para rellenar un campo de texto: 1250 -> "12,50" o "12.50", según el idioma */
export function toInput(minor: number, currency: string): string {
	const d = decimalsOf(currency);
	return (minor / 10 ** d).toFixed(d).replace('.', decimalMark());
}

/** Acepta "12", "12,5", "12.50" y "1.234,50". Devuelve null si no es un importe válido. */
export function parseMoney(text: string, currency: string): number | null {
	const d = decimalsOf(currency);
	const clean = text.replace(/\s/g, '');
	let whole: string;
	let fraction = '';

	// Con tres decimales, en "1,250" son decimales y no miles.
	const fractional = d === 3 && /^\d+[.,]\d{3}$/.test(clean);
	if (!fractional && (/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(clean) || /^[1-9]\d{0,2}(?:,\d{3})+$/.test(clean))) {
		whole = clean.replace(/[.,]/g, ''); // solo separadores de miles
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

/** Qué decir de un importe que no vale. `hint` es lo que se pide si no es por grande. */
export const amountProblem = (text: string, hint = m.amount_hint({ example: toInput(1250, 'EUR') })) =>
	text.replace(/^0+|[.,]\d{0,2}$|\D/g, '').length > MAX_DIGITS ? m.amount_too_big({ digits: MAX_DIGITS }) : hint;
