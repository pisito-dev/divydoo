import { splitByShares, splitEvenly, type Splits } from '../money/balances';
import type { Expense, Person } from '../db';
import { formatMoney, parseMoney, toInput } from '../money/money';
import { m } from '../paraglide/messages.js';
import { sameSplit, type Money } from '../recurring/repeat.js';

type Mode = Expense['splitMode'];
interface Start {
	/** The expense's id: decides who gets the leftover cent. */
	id: string;
	expense?: Expense;
	/** The parts of `expense`, in the currency it was written in. */
	parts?: Splits;
	/** The ones from the last expense split by shares. */
	lastShares?: Splits;
}
interface Now {
	people: Person[];
	amount: number | null;
	currency: string;
}

const sum = (parts: (number | null)[]) => parts.reduce<number>((total, part) => total + (part ?? 0), 0);

/** Who an expense is for and what each one's part is, while it's being written. */
export class SplitDraft {
	mode = $state<Mode>('equal');
	/** What's been chosen for each person. The ones added to the group meanwhile aren't here. */
	#included = $state<Record<string, boolean>>({});
	#shares = $state<Splits>({});
	/** What's typed by hand under "Exact". Whoever isn't here gets what's left. */
	exact = $state<Record<string, string>>({});
	/** The last chosen one other than "Exact": those not typed start from it. */
	#base = $state<'equal' | 'shares'>('equal');
	readonly #id: string;
	/** How it's saved. */
	readonly #saved?: Omit<Money, 'paidBy'>;
	readonly #now: () => Now;

	/** `now` is looked at again whenever something it returns changes. */
	constructor({ id, expense, parts, lastShares }: Start, now: () => Now) {
		this.#id = id;
		this.#now = now;
		if (expense && parts) this.#saved = { splitMode: expense.splitMode, splits: parts, shares: expense.shares };
		const { people, currency } = now();
		const forEach = <T>(value: (personId: string) => T) => Object.fromEntries(people.map((p) => [p.id, value(p.id)]));
		this.#included = forEach((personId) => !expense || personId in expense.splits);
		const saved = expense?.splitMode === 'shares' ? expense.shares : undefined;
		this.#shares = forEach((personId) => (saved ? (saved[personId] ?? 0) : (lastShares?.[personId] ?? 1)));
		if (!expense) return;
		this.choose(expense.splitMode);
		if (expense.splitMode === 'exact' && parts)
			this.exact = forEach((personId) => (parts[personId] ? toInput(parts[personId], currency) : ''));
	}

	choose(mode: Mode) {
		this.mode = mode;
		if (mode !== 'exact') this.#base = mode;
	}
	include = (personId: string, included: boolean) => (this.#included[personId] = included);
	addShares = (personId: string, count: number) => (this.#shares[personId] = this.shares[personId] + count);
	write = (personId: string, text: string) => (this.exact[personId] = text);

	/** Someone added to the group while a new expense is being written goes in it, unless it's only for a few. */
	#newcomer(chosen: (boolean | number)[]) {
		return !this.#saved && chosen.every(Boolean);
	}
	/** Whether each one goes in the even split. */
	readonly included: Record<string, boolean> = $derived.by(() => {
		const other = this.#newcomer(Object.values(this.#included));
		return Object.fromEntries(this.#now().people.map(({ id }) => [id, this.#included[id] ?? other]));
	});
	/** How many shares each one counts as. */
	readonly shares: Splits = $derived.by(() => {
		const other = Number(this.#newcomer(Object.values(this.#shares)));
		return Object.fromEntries(this.#now().people.map(({ id }) => [id, this.#shares[id] ?? other]));
	});

	/** If nothing has changed, just as it was: on a repeating one, the leftover cent goes by turns and not by its id. */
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

	/** What's typed, in cents. Null if it makes no sense. */
	readonly #written = $derived.by(() => {
		const { people, currency } = this.#now();
		const typed = people.filter(({ id }) => id in this.exact).map(({ id }) => [id, this.exact[id]]);
		return Object.fromEntries(typed.map(([id, text]) => [id, text.trim() ? parseMoney(text, currency) : 0]));
	});
	/** What's left of the total, among those not typed. */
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
	/** Positive, what's missing to reach the total; negative, what's over. */
	readonly remaining = $derived.by(() => (this.#now().amount ?? 0) - sum(this.#parts.map(({ part }) => part)));
	/** Id of the first person with an amount that makes no sense. */
	readonly badPart = $derived.by(() => (this.mode === 'exact' ? this.#parts.find(({ part }) => part === null)?.id : undefined));

	/** Each one's part. Whoever isn't taking part doesn't show. */
	readonly splits: Splits = $derived.by(() => {
		if (this.mode === 'equal') return this.equalSplits;
		if (this.mode === 'shares') return this.shareSplits;
		return Object.fromEntries(this.#parts.flatMap(({ id, part }) => (part ? [[id, part]] : [])));
	});
	/** The same in another currency, where that's the total. Under "Exact", in proportion to what's typed. */
	scaledTo(total: number): Splits {
		if (this.mode === 'equal') return splitEvenly(total, Object.keys(this.splits), this.#id);
		return splitByShares(total, this.mode === 'shares' ? this.shares : this.splits, this.#id);
	}
	/** Why it can't be saved like this. An amount that makes no sense is explained at its field. */
	readonly problem = $derived.by(() => {
		const { amount, currency } = this.#now();
		if (this.badPart) return '';
		if (this.mode !== 'exact') return Object.keys(this.splits).length ? '' : m.split_pick_someone();
		if (!amount || this.remaining === 0) return '';
		const difference = formatMoney(Math.abs(this.remaining), currency);
		return (this.remaining > 0 ? m.split_missing_error : m.split_extra_error)({ amount: difference });
	});
	/** The field to go to if something doesn't add up. */
	readonly wrongField = $derived.by(() => {
		const first = this.#parts[0]?.id;
		if (this.mode !== 'exact') return `split-${first}`;
		return `part-${this.badPart ?? this.#parts.find(({ part }) => !part)?.id ?? first}`;
	});
}
