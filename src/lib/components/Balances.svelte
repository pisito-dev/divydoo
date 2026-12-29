<script lang="ts">
	import type { Paid } from '#lib/balances.ts';
	import { resolve } from '$app/paths';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { addPayment, addPayments, deletePayment, deletePayments } from '#lib/data.ts';
	import { today } from '#lib/dates.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';
	import { present } from '#lib/people.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import Avatar from './Avatar.svelte';
	import Logo from './Logo.svelte';
	import ShareAccounts from './ShareAccounts.svelte';

	interface Props {
		group: Group;
		people: Person[];
		balances: Map<string, number>;
		debts: Paid[];
		me?: Person;
		expenses: Expense[];
		payments: Payment[];
		/** Su nombre de verdad, también el tuyo: es el que sale en lo que se comparte. */
		fullNameOf: (id: string) => string;
	}
	let { group, people, balances, debts, me, expenses, payments, fullNameOf }: Props = $props();

	const started = $derived(expenses.length + payments.length > 0);

	const byId = $derived(new Map(people.map((p) => [p.id, p])));
	const max = $derived(Math.max(1, ...[...balances.values()].map(Math.abs)));
	const nameOf = (id: string) => (id === me?.id ? 'Tú' : (byId.get(id)?.name ?? '¿?'));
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

	async function settleAll() {
		// Lo que se ve en el popup es lo que se apunta, aunque llegue un cambio mientras tanto.
		const shown = debts;
		const yes = await confirmAction({
			title: '¿Saldar todas las deudas?',
			text: 'Se apuntarán estos pagos con fecha de hoy:',
			lines: shown.map(
				(d) =>
					`${nameOf(d.from)} ${d.from === me?.id ? 'pagas' : 'paga'} ${money(d.amount)} a ${d.to === me?.id ? 'ti' : nameOf(d.to)}`
			),
			action: 'Saldar deudas',
			danger: false
		});
		if (!yes || saving) return;
		saving = true;
		try {
			const ids = await addPayments(group, shown.map((d) => ({ ...d, date: today() })));
			toast.show(`${ids.length} pagos apuntados`, () => deletePayments(ids));
		} finally {
			saving = false;
		}
	}
</script>

{#snippet share()}
	<ul class="list share">
		<li><ShareAccounts {group} {expenses} {payments} {debts} nameOf={fullNameOf} /></li>
	</ul>
{/snippet}

{#if debts.length}
	<h2>Para quedar en paz</h2>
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
				</span>
				{#if !group.archivedAt}
					<button
						aria-label="Marcar como pagado: {nameOf(debt.from)} a {nameOf(debt.to)}, {money(debt.amount)}"
						onclick={() => settle(debt)}>Pagado</button
					>
				{/if}
			</li>
		{/each}
	</ul>
	{#if !group.archivedAt}
		<div class="more">
			{#if debts.length > 1}<button onclick={settleAll}>Saldar deudas</button>{/if}
			<a class="button" href={resolve('/groups/[id]/payments/[paymentId]', { id: group.id, paymentId: 'new' })}>Apuntar otro pago</a>
		</div>
	{/if}

	<h2>Cómo va cada uno</h2>
	<ul class="list">
		{#each present(people, (id) => Boolean(balances.get(id))) as person (person.id)}
			{const value = $derived(balances.get(person.id) ?? 0)}
			<li class="line">
				<Avatar {person} {people} />
				<span class="grow">{person.name}{person.id === me?.id ? ' (tú)' : ''}</span>
				<strong class={['num', { plus: value > 0, minus: value < 0 }]}>
					{value > 0 ? '+' : ''}{money(value)}
				</strong>
				{#if value}
					<span class="axis" aria-hidden="true">
						<span class={['bar', { owes: value < 0 }]} style:width="{(Math.abs(value) / max) * 50}%"></span>
					</span>
				{/if}
			</li>
		{/each}
	</ul>
	{@render share()}
{:else}
	<div class="empty">
		<div class="mark"><Logo /></div>
		<p><strong>{started ? 'Estáis en paz' : 'Aún no hay cuentas que hacer'}</strong></p>
		<p class="muted">
			{started ? 'Nadie debe nada a nadie.' : group.archivedAt ? 'Este grupo no llegó a tener gastos.' : 'Cuando apuntes gastos, aquí verás quién paga a quién.'}
		</p>
		{#if started && !group.archivedAt}
			<a class="button other" href={resolve('/groups/[id]/payments/[paymentId]', { id: group.id, paymentId: 'new' })}>Apuntar un pago</a>
		{/if}
	</div>
	{#if started}{@render share()}{/if}
{/if}

<style>
	.share {
		margin-top: 1.4rem;
	}
	.more {
		display: flex;
		gap: 0.6rem;
		margin-top: 0.6rem;
	}
	.more > * {
		flex: 1;
		padding-inline: 0.4rem;
	}
	.other {
		margin-top: 0.75rem;
	}
	.line {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.1rem 0.75rem;
		padding: 0.7rem 0.82rem;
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
