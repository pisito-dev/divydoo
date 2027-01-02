<script lang="ts" module>
	import type { RepeatDraft } from '#lib/recurring/repeat-draft.ts';

	/** What holds just as well in another group. Who pays and the split don't: the people are different. */
	export interface ExpenseDraft {
		title: string;
		amountText: string;
		/** Only if there's an amount: it mustn't go from euros to pounds without anyone touching it. */
		currency?: string;
		category: string;
		note: string;
		date: string;
		repeat: RepeatDraft;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { askSince } from '#lib/recurring/ask-since.ts';
	import { totalOf } from '#lib/money/balances.ts';
	import type { Catalog } from '#lib/expenses/category.ts';
	import { Conversion } from '#lib/money/conversion.svelte.ts';
	import { adoptCategory, currentUser, isMe, watchRates, type ExpenseInput } from '#lib/data.ts';
	import { today } from '#lib/common/dates.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { saveError } from '#lib/common/errors.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import type { Repeating } from '#lib/recurring/include.ts';
	import { MAX_TITLE } from '#lib/common/limits.ts';
	import { rememberSums } from '#lib/money/frequent-sums.ts';
	import { amountProblem, parseMoney, toInput } from '#lib/money/money.ts';
	import { originalOf } from '#lib/money/rates.ts';
	import { draftOf, forNextOf, repeatChange, repeatOf, ruleOf } from '#lib/recurring/repeat-draft.ts';
	import { changeText } from '#lib/recurring/repeat-text.ts';
	import { missingDates, moneyOf, stoppedBy } from '#lib/recurring/repeat.js';
	import { repeatsEnabled } from '#lib/recurring/repeats-enabled.ts';
	import { SplitDraft } from '#lib/expenses/split-draft.svelte.ts';
	import { stored } from '#lib/device/stored.ts';
	import { m } from '#lib/paraglide/messages.js';
	import AmountField from '../money/AmountField.svelte';
	import CategoryPicker from '../categories/CategoryPicker.svelte';
	import DateField from '../ui/DateField.svelte';
	import NoteField from '../ui/NoteField.svelte';
	import RepeatField from '../recurring/RepeatField.svelte';
	import RepeatingLink from '../recurring/RepeatingLink.svelte';
	import SaveButton from '../ui/SaveButton.svelte';
	import SplitField from './SplitField.svelte';
	import TextField from '../ui/TextField.svelte';

	interface Props {
		group: Group;
		people: Person[];
		/** The expense's id: decides who gets the leftover cent. */
		id: string;
		expense?: Expense;
		/** What was typed before switching groups. */
		from?: ExpenseDraft;
		/** The one carrying the repetition of its series, if it isn't this one. */
		repeating?: Repeating;
		/** The shares of the last expense split this way: a couple usually always counts as two. */
		lastShares?: Record<string, number>;
		catalog: Catalog;
		/** `fill`: also add the ones missing up to today. `before`: the expense as it was when opened. */
		onsave: (input: ExpenseInput, fill: boolean, before?: Expense) => Promise<unknown>;
	}
	let { group, people, id, expense, from, repeating, lastShares, catalog, onsave }: Props = $props();

	// The form starts from the saved expense and isn't overwritten if a sync arrives while editing.
	const start = untrack(() => {
		// A repeating one is copied as is, with the first one's rate: it's only allowed in the group's currency.
		const fixedCurrency = Boolean(repeating || expense?.repeat);
		return {
			fixedCurrency,
			/** The group's: the parts are stored and the balances kept in it. */
			home: group.currency,
			expense,
			original: expense && !fixedCurrency ? originalOf(expense, totalOf(expense.splits)) : undefined,
			// Whoever adds it is usually the one paying. If we don't know who that is, the last one who paid.
			me: people.find((p) => isMe(p, currentUser.value.email))?.id,
			lastPayer: people.find((p) => p.id === stored.get(`payer:${group.id}`))?.id,
			lastCurrency: stored.get(`currency:${group.id}`) || undefined,
			// The usual stays folded: you pay, split evenly among everyone.
			unusual: Boolean(expense && (expense.splitMode !== 'equal' || Object.keys(expense.splits).length < people.length)),
			/** What holds the same for a saved one as for a half-written one from another group. */
			texts: expense ?? from,
			from
		};
	});
	const { home, original, me } = start;

	/** The one the expense is written in. */
	let currency = $state((start.expense ? original?.currency : (start.from?.currency ?? start.lastCurrency)) ?? home);
	let amountText = $state(untrack(() =>
		start.expense ? toInput(original?.amount ?? totalOf(start.expense.splits), currency) : (start.from?.amountText ?? '')
	));
	let title = $state(start.texts?.title ?? '');
	let date = $state(start.texts?.date ?? today());
	let category = $state(start.texts?.category ?? '');
	let note = $state(start.texts?.note ?? '');
	let paidBy = $state(start.expense?.paidBy ?? me ?? start.lastPayer ?? untrack(() => people[0]?.id) ?? '');
	let splitOpen = $state(start.unusual);
	let tried = $state(false);
	let failure = $state('');
	let saving = $state(false);

	const amount = $derived(parseMoney(amountText, currency));
	const day = $derived(watchRates(date || today()));
	const conversion = new Conversion(home, () => ({ amount, currency, date, day: $day }), original, start.expense?.date);
	const { foreign, total } = $derived(conversion);
	const split = untrack(
		() =>
			new SplitDraft({ id, expense, parts: original?.splits ?? expense?.splits, lastShares }, () => ({ people, amount, currency }))
	);
	const homeSplits = $derived(foreign && total ? split.scaledTo(total) : split.splits);

	const saved = start.expense?.repeat;
	let repeatDraft = $state<RepeatDraft>(
		start.from ? { ...start.from.repeat, on: start.from.repeat.on && untrack(() => !foreign) } : draftOf(saved)
	);
	/** Only possible in the group's currency. */
	const repeat = $derived(foreign ? undefined : repeatOf($state.snapshot(repeatDraft), date || today(), saved));
	const missing = $derived(repeat ? missingDates(repeat, date || today(), today()).length : 0);
	/** Whoever pays, if they're no longer in the group. */
	const gone = $derived(people.find((p) => p.id === paidBy && p.leftAt));
	const alone = $derived(
		stoppedBy(
			{ paidBy, splitMode: split.mode, splits: split.splits, repeat },
			(personId) => !people.find((p) => p.id === personId)?.leftAt
		) === 'alone'
	);
	const change = $derived(
		changeText({ paidBy, splitMode: split.mode, splits: split.splits, shares: split.shares }, repeat, currency, people)
	);

	const amountError = $derived(tried && !amount ? amountProblem(amountText, currency) : '');
	const totalError = $derived(
		tried && amount && foreign && !total
			? amountProblem(conversion.text ?? '', home, m.amount_hint_in({ currency: home, example: toInput(1250, home) }))
			: ''
	);
	/** They were removed from the group while this was being written. */
	const payerError = $derived(people.some((p) => p.id === paidBy) ? '' : m.person_choose_other());
	const splitError = $derived(tried ? split.problem : '');
	const repeatError = $derived(tried && !foreign && repeatDraft.on && !ruleOf(repeatDraft, 1) ? m.repeat_every_error() : '');

	export const draft = (): ExpenseDraft => ({
		title,
		amountText,
		currency: amountText.trim() ? currency : undefined,
		category,
		note,
		date,
		repeat: $state.snapshot(repeatDraft)
	});

	/** So that the next expense starts with the same. */
	function remember() {
		stored.set(`payer:${group.id}`, paidBy);
		// The group's isn't remembered: it can still be changed while there's nothing recorded.
		if (!start.expense) stored.set(`currency:${group.id}`, currency === home ? '' : currency);
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		tried = true;
		if (!amount) return focusField('amount');
		if (totalError) return focusField('total');
		if (!date) return focusField('date');
		if (payerError) {
			splitOpen = true;
			return focusField('payer');
		}
		if (split.badPart || splitError) {
			splitOpen = true;
			return focusField(split.wrongField);
		}
		if (repeatError) return focusField('repeat-every');

		const written = moneyOf({ paidBy, splitMode: split.mode, splits: homeSplits, shares: split.shares });
		const changes = expense && repeat && saved && !repeating;
		const answer = changes ? await askSince(written, moneyOf(expense), repeat, Boolean(gone)) : { money: written, then: repeat?.then, now: undefined };
		if (!answer) return;
		const { money, then, now } = answer;
		const original = conversion.original(split.mode === 'exact' ? split.splits : undefined);
		const repeats = repeatsEnabled && !repeating;
		saving = true;
		remember();
		try {
			await onsave(
				{
					title: title.trim(),
					category: await adoptCategory(group, category),
					note: note.trim(),
					date,
					shares: {},
					...money,
					...(repeats ? repeatChange(repeat && { ...repeat, then }, saved, expense?.series) : {}),
					...(repeats && expense ? forNextOf(expense, Boolean(repeat), now) : {}),
					// One that has never been in another currency carries nothing.
					...(original || start.expense?.original ? { original: original ?? null } : {})
				},
				Boolean(repeats && missing && repeatDraft.fill),
				start.expense
			);
			rememberSums(amountText);
		} catch (cause) {
			failure = saveError(cause);
			saving = false;
		}
	}
</script>

<form onsubmit={submit} novalidate>
	<AmountField
		bind:text={amountText}
		bind:currency
		{home}
		fixed={start.fixedCurrency}
		mine={[home, start.lastCurrency ?? home, currency]}
		{conversion}
		focused={!start.expense && !start.from}
		error={amountError}
		{totalError}
	/>
	<TextField id="title" label={m.expense_title()} maxlength={MAX_TITLE} placeholder={m.expense_title_placeholder()} bind:value={title} />
	<DateField bind:value={date} {tried} />
	<CategoryPicker {group} {catalog} {title} bind:value={category} />
	<SplitField {split} {people} {me} {amount} {currency} {tried} {payerError} error={splitError} bind:paidBy bind:open={splitOpen} />

	{#if repeatsEnabled && repeating}
		<RepeatingLink last={repeating} />
	{:else if repeatsEnabled && !foreign}
		<RepeatField bind:draft={repeatDraft} {date} {repeat} error={repeatError} {missing} {gone} {people} {me} {alone} {change} />
	{/if}

	<NoteField bind:value={note} />
	<SaveButton label={m.expense_save()} {failure} disabled={saving} />
</form>
