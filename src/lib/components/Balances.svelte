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
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from './Avatar.svelte';
	import Logo from './Logo.svelte';
	import Rich, { plain } from './Rich.svelte';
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
	const nameOf = (id: string) => (id === me?.id ? m.you() : (byId.get(id)?.name ?? m.person_unknown()));
	const money = (amount: number) => formatMoney(amount, group.currency);

	function line({ from, to, amount: owed }: Paid) {
		const amount = money(owed);
		if (from === me?.id) return m.debt_you_pay({ to: nameOf(to), amount });
		if (to === me?.id) return m.debt_pays_you({ from: nameOf(from), amount });
		return m.debt_pays({ from: nameOf(from), to: nameOf(to), amount });
	}
	function whoPays(debt: Paid) {
		const [from, to] = [plain(nameOf(debt.from)), plain(nameOf(debt.to))];
		if (debt.from === me?.id) return m.balances_you_pay({ to });
		return debt.to === me?.id ? m.balances_pays_you({ from }) : m.balances_pays({ from, to });
	}

	let saving = $state(false);

	/** Un toque y queda pagado. Si ha sido sin querer, se deshace desde el aviso. */
	async function settle(debt: Paid) {
		if (saving) return; // un doble toque no apunta dos pagos
		saving = true;
		try {
			const id = await addPayment(group, { ...debt, date: today() });
			toast.show(m.payment_added(), () => deletePayment(id));
		} finally {
			saving = false;
		}
	}

	async function settleAll() {
		// Lo que se ve en el popup es lo que se apunta, aunque llegue un cambio mientras tanto.
		const shown = debts;
		const yes = await confirmAction({
			title: m.balances_settle_title(),
			text: m.balances_settle_text(),
			lines: shown.map(line),
			action: m.balances_settle(),
			danger: false
		});
		if (!yes || saving) return;
		saving = true;
		try {
			const ids = await addPayments(group, shown.map((d) => ({ ...d, date: today() })));
			toast.show(m.payments_added({ count: ids.length }), () => deletePayments(ids));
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
	<h2>{m.balances_title()}</h2>
	<ul class="list">
		{#each debts as debt (debt.from + debt.to)}
			{const from = $derived(byId.get(debt.from))}
			<li class="row">
				{#if from}<Avatar person={from} {people} />{/if}
				<span class="grow">
					<Rich text={whoPays(debt)} />
					<br /><span class="num">{money(debt.amount)}</span>
				</span>
				{#if !group.archivedAt}
					<button
						aria-label={m.balances_mark({ from: nameOf(debt.from), to: nameOf(debt.to), amount: money(debt.amount) })}
						onclick={() => settle(debt)}>{m.balances_paid()}</button
					>
				{/if}
			</li>
		{/each}
	</ul>
	{#if !group.archivedAt}
		<div class="more">
			{#if debts.length > 1}<button onclick={settleAll}>{m.balances_settle()}</button>{/if}
			<a class="button" href={resolve('/groups/[id]/payments/[paymentId]', { id: group.id, paymentId: 'new' })}>{m.balances_other_payment()}</a>
		</div>
	{/if}

	<h2>{m.balances_each()}</h2>
	<ul class="list">
		{#each present(people, (id) => Boolean(balances.get(id))) as person (person.id)}
			{const value = $derived(balances.get(person.id) ?? 0)}
			<li class="line">
				<Avatar {person} {people} />
				<span class="grow">{person.id === me?.id ? m.person_you({ name: person.name }) : person.name}</span>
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
		<p><strong>{started ? m.balances_even() : m.balances_empty()}</strong></p>
		<p class="muted">
			{started ? m.balances_even_text() : group.archivedAt ? m.balances_empty_archived() : m.balances_empty_text()}
		</p>
		{#if started && !group.archivedAt}
			<a class="button other" href={resolve('/groups/[id]/payments/[paymentId]', { id: group.id, paymentId: 'new' })}>{m.balances_add_payment()}</a>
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
		text-align: center;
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
