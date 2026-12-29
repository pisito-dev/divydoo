<script lang="ts">
	import { untrack } from 'svelte';
	import type { Paid } from '#lib/balances.ts';
	import { type PaymentInput } from '#lib/data.ts';
	import { today } from '#lib/dates.ts';
	import type { Group, Payment, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import { amountProblem, formatMoney, parseMoney, toInput } from '#lib/money.ts';
	import FieldError from './FieldError.svelte';

	interface Props {
		group: Group;
		people: Person[];
		payment?: Payment;
		/** Deudas pendientes: propone una y dice cuánto queda. */
		debts?: Paid[];
		me?: Person;
		onsave: (input: PaymentInput) => Promise<unknown>;
	}
	let { group, people, payment, debts = [], me, onsave }: Props = $props();

	const currency = untrack(() => group.currency);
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
		if (!amount) return `La deuda es de ${formatMoney(debt.amount, currency)}.`;
		const left = debt.amount - amount;
		if (left > 0) return `Quedarán ${formatMoney(left, currency)} por pagar.`;
		if (left < 0) return `Son ${formatMoney(-left, currency)} más de lo que debía.`;
		return '';
	});

	/** Nadie se paga a sí mismo: si pasa a pagar quien recibía, se intercambian. */
	function setFrom(id: string) {
		if (id === to) to = from;
		from = id;
	}

	const amountError = $derived(tried && !amount ? amountProblem(amountText) : '');

	const dateError = $derived(tried && !date ? 'Elige una fecha.' : '');

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		failure = '';
		tried = true;
		if (!amount) return focusField('amount');
		if (dateError) return focusField('date');
		saving = true;
		try {
			await onsave({ from, to, amount, date });
		} catch (cause) {
			failure = `No se ha guardado: ${reasonOf(cause)}`;
			saving = false;
		}
	}
</script>

<form onsubmit={submit} novalidate>
	<div class="pair">
		<div class="field">
			<label for="from">Paga</label>
			<select id="from" bind:value={() => from, setFrom}>
				{#each people as person (person.id)}<option value={person.id}>{person.name}</option>{/each}
			</select>
		</div>
		<div class="field">
			<label for="to">Recibe</label>
			<select id="to" bind:value={to}>
				{#each people.filter((p) => p.id !== from) as person (person.id)}<option value={person.id}>{person.name}</option>{/each}
			</select>
		</div>
	</div>
	<div class="field">
		<label for="amount">Importe ({currency})</label>
		<input id="amount" class="amount num" inputmode="decimal" autocomplete="off" placeholder={toInput(0, currency)} aria-invalid={Boolean(amountError)} aria-describedby="amount-error hint" bind:value={amountText} />
		<FieldError id="amount-error" text={amountError} />
		<p class="small muted under">
			<span id="hint" aria-live="polite">{hint}</span>
			{#if debt && amount !== debt.amount}
				<button type="button" class="link all" onclick={() => (amountText = toInput(debt.amount, currency))}>Pagar todo</button>
			{/if}
		</p>
	</div>
	<div class="field">
		<label for="date">Fecha</label>
		<input id="date" type="date" required aria-invalid={Boolean(dateError)} aria-describedby="date-error" bind:value={date} />
		<FieldError id="date-error" text={dateError} />
	</div>
	{#if failure}<p class="error" role="alert">{failure}</p>{/if}
	{#if people.length < 2}<p class="small muted">Para apuntar un pago hace falta otra persona en el grupo.</p>{/if}
	<button class="primary wide" disabled={saving || !to}>Guardar pago</button>
</form>

<style>
	/* Se puede tocar con holgura sin agrandar la línea, para que nada salte al quitarse. */
	.all {
		min-height: 0;
		margin-block: -0.7rem;
		padding-block: 0.7rem;
		font-size: inherit;
		line-height: inherit;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: start;
		gap: 0.75rem;
	}
	.amount {
		font-size: 1.8rem;
		font-weight: 700;
	}
	#hint {
		margin: 0;
	}
</style>
