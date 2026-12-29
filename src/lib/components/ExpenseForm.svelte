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
	import { onMount, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { askSince } from '#lib/ask-since.ts';
	import { splitByShares, splitEvenly, totalOf } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import { Conversion } from '#lib/conversion.svelte.ts';
	import { currencyOf } from '#lib/currencies.ts';
	import { adoptCategory, db, isMe, watchRates, type ExpenseInput } from '#lib/data.ts';
	import { theOneOf, today } from '#lib/dates.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import { MAX_TITLE } from '#lib/limits.ts';
	import { amountProblem, formatMoney, parseMoney, toInput } from '#lib/money.ts';
	import { originalOf } from '#lib/rates.ts';
	import { draftOf, repeatChange, repeatOf, ruleOf } from '#lib/repeat-draft.ts';
	import { changeText, everyText } from '#lib/repeat-text.ts';
	import { missingDates, sameMoney, stoppedBy, type Money } from '#lib/repeat.js';
	import { repeatsEnabled } from '#lib/repeats-enabled.ts';
	import { SplitDraft } from '#lib/split-draft.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CategoryPicker from './CategoryPicker.svelte';
	import ConvertedAmount from './ConvertedAmount.svelte';
	import CurrencyDialog from './CurrencyDialog.svelte';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';
	import RepeatField from './RepeatField.svelte';
	import SplitField from './SplitField.svelte';

	interface Props {
		group: Group;
		people: Person[];
		/** Id del gasto: decide a quién le toca el céntimo que sobra. */
		id: string;
		expense?: Expense;
		/** Lo escrito antes de cambiar de grupo. */
		from?: ExpenseDraft;
		/** El que lleva la repetición de su serie, si no es este. */
		repeating?: Expense;
		/** Las partes del último gasto repartido así: una pareja suele contar siempre como dos. */
		lastShares?: Record<string, number>;
		catalog: Catalog;
		/** `fill`: apuntar también los que faltan hasta hoy. */
		onsave: (input: ExpenseInput, fill: boolean) => Promise<unknown>;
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
			lastPayer: people.find((p) => p.id === localStorage.getItem(`payer:${group.id}`))?.id,
			lastCurrency: localStorage.getItem(`currency:${group.id}`) ?? undefined,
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
	let choosingCurrency = $state(false);
	let amountText = $state(untrack(() =>
		start.expense ? toInput(original?.amount ?? totalOf(start.expense.splits), currency) : (start.from?.amountText ?? '')
	));
	let title = $state(start.texts?.title ?? '');
	let date = $state(start.texts?.date ?? today());
	let category = $state(start.texts?.category ?? '');
	let note = $state(start.texts?.note ?? '');
	let showNote = $state(Boolean(start.texts?.note));
	let paidBy = $state(start.expense?.paidBy ?? me ?? start.lastPayer ?? untrack(() => people[0]?.id) ?? '');
	let splitOpen = $state(start.unusual);
	let tried = $state(false);
	let failure = $state('');
	let saving = $state(false);
	let amountInput: HTMLInputElement | undefined;
	onMount(() => {
		if (!start.expense && !start.from) amountInput?.focus();
	});

	const amount = $derived(parseMoney(amountText, currency));
	const day = $derived(watchRates(date || today()));
	const conversion = new Conversion(home, () => ({ amount, currency, date, day: $day }), original, start.expense?.date);
	const { foreign, total } = $derived(conversion);
	const split = untrack(
		() =>
			new SplitDraft({ id, expense, parts: original?.splits ?? expense?.splits, lastShares }, () => ({ people, amount, currency }))
	);
	/** Las partes en la moneda del grupo. En «Exacto», en proporción a lo escrito. */
	const homeSplits = $derived.by(() => {
		if (!foreign || !total) return split.splits;
		if (split.mode === 'equal') return splitEvenly(total, Object.keys(split.splits), id);
		return splitByShares(total, split.mode === 'shares' ? split.shares : split.splits, id);
	});

	const saved = start.expense?.repeat;
	let repeatDraft = $state<RepeatDraft>(
		start.from ? { ...start.from.repeat, on: start.from.repeat.on && untrack(() => !foreign) } : draftOf(saved)
	);
	const repeat = $derived(repeatOf($state.snapshot(repeatDraft), date || today(), saved));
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
	const dateError = $derived(tried && !date ? m.date_missing() : '');
	const splitError = $derived.by(() => {
		if (!tried || split.badPart) return '';
		if (split.mode !== 'exact') return Object.keys(split.splits).length ? '' : m.split_pick_someone();
		if (!amount || split.remaining === 0) return '';
		const difference = formatMoney(Math.abs(split.remaining), currency);
		return split.remaining > 0 ? m.split_missing_error({ amount: difference }) : m.split_extra_error({ amount: difference });
	});
	const repeatError = $derived(tried && repeatDraft.on && !ruleOf(repeatDraft, 1) ? m.repeat_every_error() : '');

	export const draft = (): ExpenseDraft => ({
		title,
		amountText,
		currency: amountText.trim() ? currency : undefined,
		category,
		note,
		date,
		repeat: $state.snapshot(repeatDraft)
	});

	function chooseCurrency(code: string) {
		choosingCurrency = false;
		if (!amount) void focusField('amount');
		if (code === currency) return;
		currency = code;
		conversion.clear();
		if (code !== home) repeatDraft.on = false;
	}

	/** Para que el siguiente gasto salga ya con lo mismo. */
	function remember() {
		try {
			localStorage.setItem(`payer:${group.id}`, paidBy);
			if (!start.expense) localStorage.setItem(`currency:${group.id}`, currency);
		} catch {
			// Solo es una comodidad: si falla, no pasa nada.
		}
	}

	const moneyOf = ({ paidBy, splitMode, splits, shares }: Money): Money => ({
		paidBy,
		splitMode,
		splits,
		...(splitMode === 'shares' ? { shares: { ...shares } } : {})
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		tried = true;
		if (!amount) return focusField('amount');
		if (totalError) return focusField('total');
		if (dateError) return focusField('date');
		if (split.badPart || splitError) {
			splitOpen = true;
			return focusField(split.wrongField);
		}
		if (repeatError) return focusField('repeat-every');

		let money = moneyOf({ paidBy, splitMode: split.mode, splits: homeSplits, shares: split.shares });
		let then = repeat?.then;
		if (expense && saved && repeat && !repeating) {
			const before = moneyOf(expense);
			if (sameMoney(money, before)) money = before;
			else {
				const answer = await askSince(money, before, repeat, Boolean(gone));
				if (!answer) return;
				({ money, then } = answer);
			}
		}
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
					// Uno que nunca ha sido de otra moneda no lleva nada.
					...(original || start.expense?.original ? { original: original ?? null } : {})
				},
				Boolean(repeats && missing && repeatDraft.fill)
			);
		} catch (cause) {
			failure = m.error_save({ reason: reasonOf(cause) });
			saving = false;
		}
	}
</script>

<form onsubmit={submit} novalidate>
	<div class="field">
		<label for="amount">{start.fixedCurrency ? m.amount_label_in({ currency: home }) : m.amount_label()}</label>
		<div class={{ with: !start.fixedCurrency }}>
			<input
				id="amount"
				class="amount num"
				bind:this={amountInput}
				inputmode="decimal"
				autocomplete="off"
				placeholder={toInput(0, currency)}
				aria-invalid={Boolean(amountError)}
				aria-describedby="amount-error"
				bind:value={
					() => amountText,
					(text) => {
						amountText = text;
						if (conversion.known) conversion.clear();
					}
				}
			/>
			{#if !start.fixedCurrency}
				<button
					type="button"
					class="currency"
					aria-haspopup="dialog"
					aria-label={m.expense_currency({ currency: currencyOf(currency).name })}
					onclick={() => (choosingCurrency = true)}
				>
					{currency}<Icon name="chevron-right" />
				</button>
			{/if}
		</div>
		<FieldError id="amount-error" text={amountError} />
		{#if foreign && amount}<ConvertedAmount {conversion} {currency} {home} error={totalError} />{/if}
	</div>
	<div class="field">
		<label for="title">{m.expense_title()}</label>
		<input id="title" maxlength={MAX_TITLE} autocomplete="off" placeholder={m.expense_title_placeholder()} bind:value={title} />
	</div>
	<div class="field">
		<label for="date">{m.field_date()}</label>
		<input id="date" type="date" required aria-invalid={Boolean(dateError)} aria-describedby="date-error" bind:value={date} />
		<FieldError id="date-error" text={dateError} />
	</div>
	<CategoryPicker {group} {catalog} {title} bind:value={category} />
	<SplitField {split} {people} {me} {amount} {currency} {tried} error={splitError} bind:paidBy bind:open={splitOpen} />

	{#if repeatsEnabled && repeating?.repeat}
		<div class="list">
			<a class="row" href="{resolve('/groups/[id]/expenses/[expenseId]', { id: group.id, expenseId: repeating.id })}?last">
				<span class="tile"><Icon name="repeat" /></span>
				<span class="grow">
					{m.expense_repeats_every({ every: everyText(repeating.repeat) })}<span class="sub go">{m.expense_go_last({ which: theOneOf(repeating.date) })}</span>
				</span>
				<span class="muted"><Icon name="chevron-right" /></span>
			</a>
		</div>
	{:else if repeatsEnabled && !foreign}
		<RepeatField bind:draft={repeatDraft} {date} {repeat} error={repeatError} {missing} {gone} {people} {alone} {change} />
	{/if}

	{#if showNote}
		<div class="field">
			<label for="note">{m.expense_note()}</label>
			<textarea id="note" rows="2" maxlength="500" bind:value={note}></textarea>
		</div>
	{:else}
		<button
			type="button"
			class="link note"
			onclick={() => {
				showNote = true;
				void focusField('note');
			}}>{m.expense_add_note()}</button
		>
	{/if}

	{#if failure}<p class="error" role="alert">{failure}</p>{/if}
	<button class="primary wide" disabled={saving}>{m.expense_save()}</button>
</form>
{#if choosingCurrency}
	<CurrencyDialog
		value={currency}
		mine={[home, start.lastCurrency ?? home, currency]}
		onchoose={chooseCurrency}
		onclose={() => (choosingCurrency = false)}
	/>
{/if}

<style>
	.with {
		position: relative;
	}
	.with .amount {
		padding-right: 6.2rem;
	}
	.currency {
		position: absolute;
		top: 50%;
		right: 0.5rem;
		translate: 0 -50%;
		gap: 0.15rem;
		min-height: 2.75rem;
		padding: 0.3rem 0.5rem 0.3rem 0.8rem;
		border: 0;
		border-radius: 11px;
		background: var(--tint);
	}
	.currency :global(svg) {
		width: 1rem;
		height: 1rem;
		stroke-width: 2.5;
		rotate: 90deg;
	}
	.go {
		color: var(--brand);
		font-weight: 650;
	}
	.note {
		justify-self: start;
		margin: -0.6rem 0;
	}
</style>
