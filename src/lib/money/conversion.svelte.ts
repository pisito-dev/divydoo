import { m } from '../paraglide/messages.js';
import type { Splits } from './balances';
import { dayLabel, isNamedDay, today } from '../common/dates';
import { parseMoney } from './money';
import { convert, rateBetween, rateOf, type DayRates, type Original } from './rates';

interface Now {
	/** What's typed, in `currency`. */
	amount: number | null;
	currency: string;
	/** The expense's date. */
	date: string;
	/** That day's rates. */
	day?: DayRates;
}

/** How much an expense is in the group's currency (`home`), if it's written in another one. */
export class Conversion {
	/** The total in the group's currency, if typed by hand. */
	#text = $state<string>();
	/** The day's rate was preferred over the one set by hand. */
	#forgotten = $state(false);
	readonly #home: string;
	readonly #saved?: Original;
	readonly #savedDate?: string;
	readonly #now: () => Now;

	/** `now` is looked at again whenever something it returns changes. */
	constructor(home: string, now: () => Now, saved?: Original, savedDate?: string) {
		this.#home = home;
		this.#now = now;
		this.#saved = saved;
		this.#savedDate = savedDate;
	}

	readonly foreign = $derived.by(() => this.#now().currency !== this.#home);
	/** The rate it was saved with, as long as it's still that one. */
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
	/** Without it there's no choice but to type the total. */
	readonly known = $derived.by(() => Boolean(this.#kept?.rate ?? this.#dayRate));

	#at(kept?: Original) {
		const { amount, currency } = this.#now();
		if (!amount) return null;
		if (kept?.amount === amount) return kept.total;
		const rate = kept?.rate ?? this.#dayRate;
		return rate ? convert(amount, currency, this.#home, rate) : null;
	}
	/** Whether the field is needed: it's being corrected, or there's no rate. */
	readonly typing = $derived.by(() => this.#text !== undefined || !this.known);
	/** What's typed. Blank doesn't count, if there's a rate to follow. */
	readonly #typed = $derived.by(() => (this.#text?.trim() || !this.known ? (this.#text ?? '') : undefined));
	/** The total in the group's currency. Null: missing or not understood. */
	readonly total = $derived.by(() => {
		const { amount } = this.#now();
		if (!this.foreign || !amount) return amount;
		if (this.#typed !== undefined) return parseMoney(this.#typed, this.#home);
		return this.#at(this.#kept);
	});
	/** What it would be without typing it by hand. */
	readonly automatic = $derived.by(() => (this.foreign && this.#at(this.#kept?.manual ? undefined : this.#kept)) || 0);
	/** Whether it differs from what the rate gives. Typing the same thing it already said doesn't count. */
	readonly manual = $derived.by(() =>
		this.#typed === undefined ? Boolean(this.#kept?.manual) : this.total !== this.automatic
	);
	/** The resulting rate, to compare it with the expected one. */
	readonly rate = $derived.by(() => {
		const { amount, currency } = this.#now();
		if (this.#typed === undefined || !this.manual) return this.#kept?.rate ?? this.#dayRate;
		return amount && this.total ? rateOf(amount, currency, this.total, this.#home) : undefined;
	});
	/** "from 26 Dec", if the rate isn't today's. */
	readonly rateDay = $derived.by(() => {
		const { day } = this.#now();
		if (this.manual || this.#kept || !day) return '';
		// After midnight, the latest one may still have yesterday's date.
		if (day.id === today() || Date.now() - day.at < 3 * 3_600_000) return '';
		const label = dayLabel(day.id);
		return isNamedDay(day.id) ? m.rate_of_day({ day: label.toLowerCase() }) : m.rate_of_date({ date: label });
	});

	get text() {
		return this.#text;
	}
	write = (text: string) => (this.#text = text);
	/** Follows the rate again, even if it was saved with one set by hand. */
	clear = () => (this.#text = undefined);
	useAutomatic = () => {
		this.#forgotten = Boolean(this.#kept?.manual);
		this.clear();
	};

	/** What's saved with the expense. `splits`: what was typed for each person, if it's split that way. */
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
