import { splitByShares, splitEvenly, type Splits } from './balances';
import type { Expense, Person } from './db';
import { formatMoney, parseMoney, toInput } from './money';
import { m } from './paraglide/messages.js';
import { sameSplit, type Money } from './repeat.js';

type Mode = Expense['splitMode'];
interface Start {
	/** Id del gasto: decide a quién le toca el céntimo que sobra. */
	id: string;
	expense?: Expense;
	/** Las partes de `expense`, en la moneda en la que se escribió. */
	parts?: Splits;
	/** Las del último gasto repartido por partes. */
	lastShares?: Splits;
}
interface Now {
	people: Person[];
	amount: number | null;
	currency: string;
}

const sum = (parts: (number | null)[]) => parts.reduce<number>((total, part) => total + (part ?? 0), 0);

/** Entre quién va un gasto y cuánto le toca a cada uno, mientras se escribe. */
export class SplitDraft {
	mode = $state<Mode>('equal');
	included = $state<Record<string, boolean>>({});
	shares = $state<Splits>({});
	/** Lo escrito a mano en «Exacto». Quien no está aquí se lleva lo que quede. */
	exact = $state<Record<string, string>>({});
	/** El último elegido que no sea «Exacto»: de ahí parten los que no se han escrito. */
	#base = $state<'equal' | 'shares'>('equal');
	readonly #id: string;
	/** Cómo está guardado. */
	readonly #saved?: Omit<Money, 'paidBy'>;
	readonly #now: () => Now;

	/** `now` se vuelve a mirar cada vez que cambia algo de lo que devuelve. */
	constructor({ id, expense, parts, lastShares }: Start, now: () => Now) {
		this.#id = id;
		this.#now = now;
		if (expense && parts) this.#saved = { splitMode: expense.splitMode, splits: parts, shares: expense.shares };
		const { people, currency } = now();
		const forEach = <T>(value: (personId: string) => T) => Object.fromEntries(people.map((p) => [p.id, value(p.id)]));
		this.included = forEach((personId) => !expense || personId in expense.splits);
		const saved = expense?.splitMode === 'shares' ? expense.shares : undefined;
		this.shares = forEach((personId) => (saved ? (saved[personId] ?? 0) : (lastShares?.[personId] ?? 1)));
		if (!expense) return;
		this.choose(expense.splitMode);
		if (expense.splitMode === 'exact' && parts)
			this.exact = forEach((personId) => (parts[personId] ? toInput(parts[personId], currency) : ''));
	}

	choose(mode: Mode) {
		this.mode = mode;
		if (mode !== 'exact') this.#base = mode;
	}
	include = (personId: string, included: boolean) => (this.included[personId] = included);
	addShares = (personId: string, count: number) => (this.shares[personId] += count);
	write = (personId: string, text: string) => (this.exact[personId] = text);

	/** Si no ha cambiado nada, tal cual estaba: en uno que se repite, el céntimo que sobra va por turnos y no por su id. */
	#keep(split: Omit<Money, 'paidBy'>): Splits {
		return this.#saved && sameSplit(split, this.#saved) ? this.#saved.splits : split.splits;
	}

	readonly equalSplits = $derived.by(() => {
		const { people, amount } = this.#now();
		const ids = people.filter((p) => this.included[p.id]).map((p) => p.id);
		return this.#keep({ splitMode: 'equal', splits: splitEvenly(amount ?? 0, ids, this.#id) });
	});
	readonly shareSplits = $derived.by(() =>
		this.#keep({ splitMode: 'shares', shares: this.shares, splits: splitByShares(this.#now().amount ?? 0, this.shares, this.#id) })
	);

	/** Lo escrito, en céntimos. Null si no se entiende. */
	readonly #written = $derived.by(() => {
		const { currency } = this.#now();
		return Object.fromEntries(
			Object.entries(this.exact).map(([id, text]) => [id, text.trim() ? parseMoney(text, currency) : 0])
		);
	});
	/** Lo que queda del total, entre los que no se han escrito. */
	readonly rest = $derived.by(() => {
		const { people, amount } = this.#now();
		const left = (amount ?? 0) - sum(Object.values(this.#written));
		const weightOf = (id: string) => (this.#base === 'shares' ? this.shares[id] : Number(this.included[id]));
		const others = people.filter((p) => !(p.id in this.exact)).map((p) => [p.id, weightOf(p.id)]);
		return splitByShares(Math.max(0, left), Object.fromEntries(others), this.#id);
	});
	readonly #parts = $derived.by(() =>
		this.#now().people.map((p) => ({ id: p.id, part: p.id in this.#written ? this.#written[p.id] : (this.rest[p.id] ?? 0) }))
	);
	/** Positivo, lo que falta para llegar al total; negativo, lo que sobra. */
	readonly remaining = $derived.by(() => (this.#now().amount ?? 0) - sum(this.#parts.map(({ part }) => part)));
	/** Id de la primera persona con un importe que no se entiende. */
	readonly badPart = $derived.by(() => (this.mode === 'exact' ? this.#parts.find(({ part }) => part === null)?.id : undefined));

	/** Lo que le toca a cada uno. Quien no participa no sale. */
	readonly splits: Splits = $derived.by(() => {
		if (this.mode === 'equal') return this.equalSplits;
		if (this.mode === 'shares') return this.shareSplits;
		return Object.fromEntries(this.#parts.flatMap(({ id, part }) => (part ? [[id, part]] : [])));
	});
	/** Lo mismo en otra moneda, donde el total es ese. En «Exacto», en proporción a lo escrito. */
	scaledTo(total: number): Splits {
		if (this.mode === 'equal') return splitEvenly(total, Object.keys(this.splits), this.#id);
		return splitByShares(total, this.mode === 'shares' ? this.shares : this.splits, this.#id);
	}
	/** Por qué no se puede guardar así. Un importe que no se entiende se explica en su campo. */
	readonly problem = $derived.by(() => {
		const { amount, currency } = this.#now();
		if (this.badPart) return '';
		if (this.mode !== 'exact') return Object.keys(this.splits).length ? '' : m.split_pick_someone();
		if (!amount || this.remaining === 0) return '';
		const difference = formatMoney(Math.abs(this.remaining), currency);
		return (this.remaining > 0 ? m.split_missing_error : m.split_extra_error)({ amount: difference });
	});
	/** El campo al que hay que ir si algo no cuadra. */
	readonly wrongField = $derived.by(() => {
		const first = this.#parts[0]?.id;
		if (this.mode !== 'exact') return `split-${first}`;
		return `part-${this.badPart ?? this.#parts.find(({ part }) => !part)?.id ?? first}`;
	});
}
