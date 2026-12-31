<script lang="ts" module>
	import type { RepeatDraft } from '#lib/repeat-draft.ts';

	/** Lo que vale igual en otro grupo. Quién paga y el reparto no: la gente es otra. */
	export interface ExpenseDraft {
		title: string;
		amountText: string;
		/** Solo si hay importe: que no pase de euros a libras sin que nadie lo toque. */
		currency?: string;
		category: string;
		note: string;
		date: string;
		repeat: RepeatDraft;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { askSince } from '#lib/ask-since.ts';
	import { totalOf } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import { Conversion } from '#lib/conversion.svelte.ts';
	import { adoptCategory, db, isMe, watchRates, type ExpenseInput } from '#lib/data.ts';
	import { today } from '#lib/dates.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { saveError } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import type { Repeating } from '#lib/include.ts';
	import { MAX_TITLE } from '#lib/limits.ts';
	import { amountProblem, parseMoney, toInput } from '#lib/money.ts';
	import { originalOf } from '#lib/rates.ts';
	import { draftOf, forNextOf, repeatChange, repeatOf, ruleOf } from '#lib/repeat-draft.ts';
	import { changeText } from '#lib/repeat-text.ts';
	import { missingDates, moneyOf, stoppedBy } from '#lib/repeat.js';
	import { repeatsEnabled } from '#lib/repeats-enabled.ts';
	import { SplitDraft } from '#lib/split-draft.svelte.ts';
	import { stored } from '#lib/stored.ts';
	import { m } from '#lib/paraglide/messages.js';
	import AmountField from './AmountField.svelte';
	import CategoryPicker from './CategoryPicker.svelte';
	import DateField from './DateField.svelte';
	import NoteField from './NoteField.svelte';
	import RepeatField from './RepeatField.svelte';
	import RepeatingLink from './RepeatingLink.svelte';
	import SaveButton from './SaveButton.svelte';
	import SplitField from './SplitField.svelte';
	import TextField from './TextField.svelte';

	interface Props {
		group: Group;
		people: Person[];
		/** Id del gasto: decide a quién le toca el céntimo que sobra. */
		id: string;
		expense?: Expense;
		/** Lo escrito antes de cambiar de grupo. */
		from?: ExpenseDraft;
		/** El que lleva la repetición de su serie, si no es este. */
		repeating?: Repeating;
		/** Las partes del último gasto repartido así: una pareja suele contar siempre como dos. */
		lastShares?: Record<string, number>;
		catalog: Catalog;
		/** `fill`: apuntar también los que faltan hasta hoy. `before`: el gasto como estaba al abrirlo. */
		onsave: (input: ExpenseInput, fill: boolean, before?: Expense) => Promise<unknown>;
	}
	let { group, people, id, expense, from, repeating, lastShares, catalog, onsave }: Props = $props();

	// El formulario parte del gasto guardado y no se pisa si llega una sincronización mientras editas.
	const start = untrack(() => {
		// Uno que se repite se copia tal cual, con el cambio del primero: solo va en la moneda del grupo.
		const fixedCurrency = Boolean(repeating || expense?.repeat);
		return {
			fixedCurrency,
			/** La del grupo: en ella se guardan las partes y se llevan los saldos. */
			home: group.currency,
			expense,
			original: expense && !fixedCurrency ? originalOf(expense, totalOf(expense.splits)) : undefined,
			// Quien apunta suele ser quien paga. Si no sabemos quién es, el último que pagó.
			me: people.find((p) => isMe(p, db.cloud.currentUser.value.email))?.id,
			lastPayer: people.find((p) => p.id === stored.get(`payer:${group.id}`))?.id,
			lastCurrency: stored.get(`currency:${group.id}`) || undefined,
			// Lo habitual va plegado: pagas tú y a partes iguales entre todos.
			unusual: Boolean(expense && (expense.splitMode !== 'equal' || Object.keys(expense.splits).length < people.length)),
			/** Lo que vale igual en uno guardado que en uno a medias de otro grupo. */
			texts: expense ?? from,
			from
		};
	});
	const { home, original, me } = start;

	/** En la que se escribe el gasto. */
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
	/** Solo se puede en la moneda del grupo. */
	const repeat = $derived(foreign ? undefined : repeatOf($state.snapshot(repeatDraft), date || today(), saved));
	const missing = $derived(repeat ? missingDates(repeat, date || today(), today()).length : 0);
	/** Quien paga, si ya no está en el grupo. */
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

	const amountError = $derived(tried && !amount ? amountProblem(amountText) : '');
	const totalError = $derived(
		tried && amount && foreign && !total
			? amountProblem(conversion.text ?? '', m.amount_hint_in({ currency: home, example: toInput(1250, home) }))
			: ''
	);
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

	/** Para que el siguiente gasto salga ya con lo mismo. */
	function remember() {
		stored.set(`payer:${group.id}`, paidBy);
		if (!start.expense) stored.set(`currency:${group.id}`, currency);
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		tried = true;
		if (!amount) return focusField('amount');
		if (totalError) return focusField('total');
		if (!date) return focusField('date');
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
					// Uno que nunca ha sido de otra moneda no lleva nada.
					...(original || start.expense?.original ? { original: original ?? null } : {})
				},
				Boolean(repeats && missing && repeatDraft.fill),
				start.expense
			);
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
	<SplitField {split} {people} {me} {amount} {currency} {tried} error={splitError} bind:paidBy bind:open={splitOpen} />

	{#if repeatsEnabled && repeating}
		<RepeatingLink last={repeating} />
	{:else if repeatsEnabled && !foreign}
		<RepeatField bind:draft={repeatDraft} {date} {repeat} error={repeatError} {missing} {gone} {people} {alone} {change} />
	{/if}

	<NoteField bind:value={note} />
	<SaveButton label={m.expense_save()} {failure} disabled={saving} />
</form>
