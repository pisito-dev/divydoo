import { m } from './paraglide/messages.js';
import type { Splits } from './balances';
import { dayLabel, isNamedDay, today } from './dates';
import { parseMoney } from './money';
import { convert, rateBetween, rateOf, type DayRates, type Original } from './rates';

interface Now {
	/** Lo escrito, en `currency`. */
	amount: number | null;
	currency: string;
	/** La fecha del gasto. */
	date: string;
	/** Los cambios de ese día. */
	day?: DayRates;
}

/** Cuánto es un gasto en la moneda del grupo (`home`), si se escribe en otra. */
export class Conversion {
	/** El total en la moneda del grupo, si se ha escrito a mano. */
	#text = $state<string>();
	/** Se ha preferido el cambio del día al que se puso a mano. */
	#forgotten = $state(false);
	readonly #home: string;
	readonly #saved?: Original;
	readonly #savedDate?: string;
	readonly #now: () => Now;

	/** `now` se vuelve a mirar cada vez que cambia algo de lo que devuelve. */
	constructor(home: string, now: () => Now, saved?: Original, savedDate?: string) {
		this.#home = home;
		this.#now = now;
		this.#saved = saved;
		this.#savedDate = savedDate;
	}

	readonly foreign = $derived.by(() => this.#now().currency !== this.#home);
	/** El cambio con el que se guardó, mientras siga siendo ese. */
	readonly #kept = $derived.by(() => {
		const { currency, date } = this.#now();
		const saved = this.#saved;
		if (!saved || this.#forgotten || saved.currency !== currency) return undefined;
		return saved.manual || date === this.#savedDate ? saved : undefined;
	});
	readonly #dayRate = $derived.by(() => {
		const { day, currency } = this.#now();
		return rateBetween(day, this.#home, currency);
	});
	/** Sin él no hay más remedio que escribir el total. */
	readonly known = $derived.by(() => Boolean(this.#kept?.rate ?? this.#dayRate));

	#at(kept?: Original) {
		const { amount, currency } = this.#now();
		if (!amount) return null;
		if (kept?.amount === amount) return kept.total;
		const rate = kept?.rate ?? this.#dayRate;
		return rate ? convert(amount, currency, this.#home, rate) : null;
	}
	/** Si hace falta el campo: se está corrigiendo, o no hay cambio. */
	readonly typing = $derived.by(() => this.#text !== undefined || !this.known);
	/** Lo escrito. En blanco no cuenta, si hay un cambio que seguir. */
	readonly #typed = $derived.by(() => (this.#text?.trim() || !this.known ? (this.#text ?? '') : undefined));
	/** El total en la moneda del grupo. Null: falta o no se entiende. */
	readonly total = $derived.by(() => {
		const { amount } = this.#now();
		if (!this.foreign || !amount) return amount;
		if (this.#typed !== undefined) return parseMoney(this.#typed, this.#home);
		return this.#at(this.#kept);
	});
	/** Lo que saldría sin escribirlo a mano. */
	readonly automatic = $derived.by(() => (this.foreign && this.#at(this.#kept?.manual ? undefined : this.#kept)) || 0);
	/** Si no es lo que sale del cambio. Escribir lo mismo que ya ponía no cuenta. */
	readonly manual = $derived.by(() =>
		this.#typed === undefined ? Boolean(this.#kept?.manual) : this.total !== this.automatic
	);
	/** El cambio que ha salido, para compararlo con el que esperabas. */
	readonly rate = $derived.by(() => {
		const { amount, currency } = this.#now();
		if (this.#typed === undefined || !this.manual) return this.#kept?.rate ?? this.#dayRate;
		return amount && this.total ? rateOf(amount, currency, this.total, this.#home) : undefined;
	});
	/** "del 26 dic", si el cambio no es de hoy. */
	readonly rateDay = $derived.by(() => {
		const { day } = this.#now();
		if (this.manual || this.#kept || !day) return '';
		// Pasada la medianoche, el último aún puede llevar la fecha de ayer.
		if (day.id === today() || Date.now() - day.at < 3 * 3_600_000) return '';
		const label = dayLabel(day.id);
		return isNamedDay(day.id) ? m.rate_of_day({ day: label.toLowerCase() }) : m.rate_of_date({ date: label });
	});

	get text() {
		return this.#text;
	}
	write = (text: string) => (this.#text = text);
	/** Vuelve a seguir al cambio, aunque sea uno que se guardó puesto a mano. */
	clear = () => (this.#text = undefined);
	useAutomatic = () => {
		this.#forgotten = Boolean(this.#kept?.manual);
		this.clear();
	};

	/** Lo que se guarda con el gasto. `splits`: lo escrito para cada persona, si se reparte así. */
	original(splits?: Splits): Original | undefined {
		const { amount, currency } = this.#now();
		if (!this.foreign || !amount || !this.total) return undefined;
		return {
			currency,
			amount,
			total: this.total,
			rate: this.rate || rateOf(amount, currency, this.total, this.#home),
			...(this.manual ? { manual: true } : {}),
			...(splits ? { splits: { ...splits } } : {})
		};
	}
}
