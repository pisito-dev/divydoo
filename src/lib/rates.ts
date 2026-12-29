import { locale } from './locale.svelte';
import { decimalsOf } from './money';

/** Los cambios de un día, respecto al dólar. Los guarda api/rates.js. */
export interface DayRates {
	/** AAAA-MM-DD */
	id: string;
	realmId?: string;
	owner?: string;
	/** Cuándo eran esos. */
	at: number;
	rates: Record<string, number>;
}

/** Lo que se pagó, si fue en otra moneda. Las partes del gasto van siempre en la del grupo. */
export interface Original {
	currency: string;
	/** En la unidad mínima de `currency`. */
	amount: number;
	/** Cuántas unidades de `currency` son una de la del grupo. */
	rate: number;
	/** Si alguien ha escrito a mano cuánto fue en la moneda del grupo. */
	manual?: boolean;
	/** El total al que corresponde. */
	total: number;
	/** Solo con el reparto exacto: lo escrito para cada persona, en `currency`. */
	splits?: Record<string, number>;
}

/** Cuántas unidades de `to` son una de `from`. */
export function rateBetween(day: DayRates | undefined, from: string, to: string): number | undefined {
	const [a, b] = [day?.rates[from], day?.rates[to]];
	return a && b ? b / a : undefined;
}

/** `rate` son las unidades de `from` que hacen una de `to`. */
export const convert = (amount: number, from: string, to: string, rate: number) =>
	Math.round((amount / 10 ** decimalsOf(from) / rate) * 10 ** decimalsOf(to));

/** El cambio que sale de dos importes. */
export const rateOf = (amount: number, currency: string, total: number, home: string) =>
	amount / 10 ** decimalsOf(currency) / (total / 10 ** decimalsOf(home));

/** "1 EUR = 57,58 EGP". Si saldría un número muy pequeño, al revés: "1 EUR = 172,40 JPY". */
export function rateText(rate: number, currency: string, home: string): string {
	const [one, other, value] = rate < 0.1 ? [currency, home, 1 / rate] : [home, currency, rate];
	// Con "1,07", la cuenta hecha a mano no daría lo mismo.
	const digits = value < 10 ? 4 : 2;
	const number = new Intl.NumberFormat(locale(), { minimumFractionDigits: 2, maximumFractionDigits: digits }).format(value);
	return `1 ${one} = ${number} ${other}`;
}

/** Con una versión antigua de la app se puede cambiar el importe sin tocar esto: ya no valdría. */
export const originalOf = (expense: { original?: Original | null }, total: number) =>
	expense.original?.total === total ? expense.original : undefined;
