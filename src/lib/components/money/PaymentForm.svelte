<script lang="ts">
	import { untrack } from 'svelte';
	import type { Paid } from '#lib/money/balances.ts';
	import { type PaymentInput } from '#lib/data.ts';
	import { today } from '#lib/common/dates.ts';
	import type { Group, Payment, Person } from '#lib/db.ts';
	import { saveError } from '#lib/common/errors.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { rememberSums } from '#lib/money/frequent-sums.ts';
	import { amountProblem, formatMoney, parseMoney, toInput } from '#lib/money/money.ts';
	import { nameForYou } from '#lib/people/people.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Keypad, { amountKeyboard } from './Keypad.svelte';
	import DateField from '../ui/DateField.svelte';
	import FieldError from '../ui/FieldError.svelte';
	import SaveButton from '../ui/SaveButton.svelte';
	import TextField from '../ui/TextField.svelte';

	interface Props {
		group: Group;
		people: Person[];
		payment?: Payment;
		/** Outstanding debts: suggests one and says how much is left. */
		debts?: Paid[];
		me?: Person;
		/** `before`: the payment as it was when opened. */
		onsave: (input: PaymentInput, before?: Payment) => Promise<unknown>;
	}
	let { group, people, payment, debts = [], me, onsave }: Props = $props();

	const currency = untrack(() => group.currency);
	const before = untrack(() => payment);
	const initial = untrack(
		() => payment ?? debts.find((d) => d.from === me?.id || d.to === me?.id) ?? debts[0]
	);
	let from = $state(untrack(() => initial?.from ?? me?.id ?? people[0]?.id ?? ''));
	let to = $state(untrack(() => initial?.to ?? people.find((p) => p.id !== from)?.id ?? ''));
	let amountText = $state(untrack(() => (payment ? toInput(payment.amount, currency) : '')));
	let date = $state(untrack(() => payment?.date) ?? today());
	let tried = $state(false);
	let failure = $state('');
	let saving = $state(false);

	const amount = $derived(parseMoney(amountText, currency));
	const debt = $derived(debts.find((d) => d.from === from && d.to === to));
	const hint = $derived.by(() => {
		if (!debt) return '';
		if (!amount) return m.payment_debt({ amount: formatMoney(debt.amount, currency) });
		const left = debt.amount - amount;
		if (left > 0) return m.payment_left({ amount: formatMoney(left, currency) });
		if (left < 0) return m.payment_more({ amount: formatMoney(-left, currency) });
		return '';
	});

	/** Nobody pays themselves: if whoever was receiving becomes the payer, they swap. */
	function setFrom(id: string) {
		if (id === to) to = from;
		from = id;
	}

	/** Someone removed from the group while this was being written. */
	const goneError = (id: string) => (id && !people.some((p) => p.id === id) ? m.person_choose_other() : '');
	const amountError = $derived(tried && !amount ? amountProblem(amountText, currency) : '');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		tried = true;
		if (goneError(from)) return focusField('from');
		if (goneError(to)) return focusField('to');
		if (!amount) return focusField('amount');
		if (!date) return focusField('date');
		saving = true;
		try {
			await onsave({ from, to, amount, date }, before);
			rememberSums(amountText);
		} catch (cause) {
			failure = saveError(cause);
			saving = false;
		}
	}
</script>

<form onsubmit={submit} novalidate>
	<div class="pair">
		<div class="field">
			<label for="from">{m.payment_from()}</label>
			<select id="from" aria-invalid={Boolean(goneError(from))} aria-describedby="from-error" bind:value={() => from, setFrom}>
				{#each people as person (person.id)}<option value={person.id}>{nameForYou(person, me?.id)}</option>{/each}
			</select>
			<FieldError id="from-error" text={goneError(from)} />
		</div>
		<div class="field">
			<label for="to">{m.payment_to()}</label>
			<select id="to" aria-invalid={Boolean(goneError(to))} aria-describedby="to-error" bind:value={to}>
				{#each people.filter((p) => p.id !== from) as person (person.id)}<option value={person.id}>{nameForYou(person, me?.id)}</option>{/each}
			</select>
			<FieldError id="to-error" text={goneError(to)} />
		</div>
	</div>
	<TextField
		id="amount"
		class="amount num"
		label={m.amount_label_in({ currency })}
		inputmode={amountKeyboard}
		placeholder={toInput(0, currency)}
		error={amountError}
		aria-describedby="amount-error hint"
		bind:value={amountText}
	>
		<Keypad for="amount" text={amountText} {currency} />
		<p class="small muted under">
			<span id="hint" aria-live="polite">{hint}</span>
			{#if debt && amount !== debt.amount}
				<button type="button" class="link tight" onclick={() => (amountText = toInput(debt.amount, currency))}>{m.payment_all()}</button>
			{/if}
		</p>
	</TextField>
	<DateField bind:value={date} {tried} />
	{#if people.length < 2}<p class="small muted">{m.payment_alone()}</p>{/if}
	<SaveButton label={m.payment_save()} {failure} disabled={saving || !to} />
</form>

<style>
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: start;
		gap: 0.75rem;
	}
	#hint {
		margin: 0;
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.pair {
			grid-template-columns: 1fr;
		}
	}
</style>
