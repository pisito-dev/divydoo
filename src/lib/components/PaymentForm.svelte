<script lang="ts">
	import { untrack } from 'svelte';
	import type { Paid } from '#lib/balances.ts';
	import { today, type PaymentInput } from '#lib/data.ts';
	import type { Group, Payment, Person } from '#lib/db.ts';
	import { formatMoney, parseMoney, toInput } from '#lib/money.ts';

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
	let error = $state('');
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

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		if (!amount) return (error = 'Escribe un importe, por ejemplo 12,50.');
		if (from === to) return (error = 'Quien paga y quien recibe tienen que ser personas distintas.');
		saving = true;
		try {
			await onsave({ from, to, amount, date: date || today() });
		} catch (cause) {
			error = `No se ha guardado: ${cause instanceof Error ? cause.message : cause}`;
			saving = false;
		}
	}
</script>

<form onsubmit={submit} novalidate>
	<div class="pair">
		<div class="field">
			<label for="from">Paga</label>
			<select id="from" bind:value={from}>
				{#each people as person (person.id)}<option value={person.id}>{person.name}</option>{/each}
			</select>
		</div>
		<div class="field">
			<label for="to">Recibe</label>
			<select id="to" bind:value={to}>
				{#each people as person (person.id)}<option value={person.id}>{person.name}</option>{/each}
			</select>
		</div>
	</div>
	<div class="field">
		<label for="amount">Importe ({currency})</label>
		<input id="amount" class="amount num" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-describedby="hint" bind:value={amountText} />
		<p id="hint" class="small muted" aria-live="polite">{hint}</p>
	</div>
	<div class="field">
		<label for="date">Fecha</label>
		<input id="date" type="date" required bind:value={date} />
	</div>
	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<button class="primary wide" disabled={saving}>Guardar pago</button>
</form>

<style>
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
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
