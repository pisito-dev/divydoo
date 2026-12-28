<script lang="ts">
	import type { Paid } from '#lib/balances.ts';
	import { resolve } from '$app/paths';
	import { addPayment, deletePayment, today } from '#lib/data.ts';
	import type { Group, Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import Avatar from './Avatar.svelte';

	interface Props {
		group: Group;
		people: Person[];
		balances: Map<string, number>;
		debts: Paid[];
		me?: Person;
	}
	let { group, people, balances, debts, me }: Props = $props();

	const byId = $derived(new Map(people.map((p) => [p.id, p])));
	const max = $derived(Math.max(1, ...[...balances.values()].map(Math.abs)));
	const nameOf = (id: string) => (id === me?.id ? 'Tú' : (byId.get(id)?.name ?? '¿?'));
	const payUrl = (debt?: Paid) =>
		resolve('/g/[id]/pago', { id: group.id }) +
		(debt ? `?de=${debt.from}&a=${debt.to}&importe=${debt.amount}` : '');
	const money = (amount: number) => formatMoney(amount, group.currency);

	let saving = $state(false);

	/** Un toque y queda pagado. Si ha sido sin querer, se deshace desde el aviso. */
	async function settle(debt: Paid) {
		if (saving) return; // un doble toque no apunta dos pagos
		saving = true;
		try {
			const id = await addPayment(group, { ...debt, date: today() });
			toast.show('Pago apuntado', () => deletePayment(id));
		} finally {
			saving = false;
		}
	}
</script>

<h2>Para quedar en paz</h2>
{#if debts.length}
	<ul class="list">
		{#each debts as debt (debt.from + debt.to)}
			{const from = $derived(byId.get(debt.from))}
			<li class="row">
				{#if from}<Avatar person={from} {people} />{/if}
				<span class="grow">
					<strong>{nameOf(debt.from)}</strong>
					{debt.from === me?.id ? 'pagas' : 'paga'} a
					<strong>{debt.to === me?.id ? 'ti' : nameOf(debt.to)}</strong>
					<br /><span class="num">{money(debt.amount)}</span>
					<a
						class="partial small"
						href={payUrl(debt)}
						aria-label="Apuntar otro importe de {nameOf(debt.from)} a {nameOf(debt.to)}">Otro importe</a
					>
				</span>
				<button
					aria-label="Marcar como pagado: {nameOf(debt.from)} a {nameOf(debt.to)}, {money(debt.amount)}"
					onclick={() => settle(debt)}>Pagado</button
				>
			</li>
		{/each}
	</ul>
{:else}
	<p class="muted">Nadie debe nada.</p>
{/if}
<a class="button other" href={payUrl()}>Apuntar otro pago</a>

<h2>Saldo de cada persona</h2>
<ul class="list">
	{#each people as person (person.id)}
		{const value = $derived(balances.get(person.id) ?? 0)}
		<li class="line">
			<Avatar {person} {people} />
			<span class="grow">{person.name}{person.id === me?.id ? ' (tú)' : ''}</span>
			<strong class={['num', { plus: value > 0, minus: value < 0 }]}>
				{value > 0 ? '+' : ''}{money(value)}
			</strong>
			<span class="axis" aria-hidden="true">
				<span class={['bar', { owes: value < 0 }]} style:width="{(Math.abs(value) / max) * 50}%"></span>
			</span>
		</li>
	{/each}
</ul>

<style>
	.partial {
		display: block;
		width: fit-content;
		padding: 0.35rem 0;
		white-space: nowrap;
	}
	.other {
		margin-top: 0.75rem;
	}
	.line {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.1rem 0.75rem;
		padding: 0.7rem 1rem 0.8rem;
	}
	.axis {
		grid-column: 2 / -1;
		position: relative;
		height: 0.55rem;
		background: linear-gradient(var(--line), var(--line)) center / 2px 100% no-repeat;
	}
	.bar {
		position: absolute;
		inset: 0 auto 0 50%;
		background: var(--plus);
		border-radius: 0 99px 99px 0;
		transition: width 0.3s;
	}
	.bar.owes {
		inset: 0 50% 0 auto;
		background: var(--minus);
		border-radius: 99px 0 0 99px;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
