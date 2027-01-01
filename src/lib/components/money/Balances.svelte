<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Paid } from '#lib/money/balances.ts';
	import { confirmAction } from '#lib/ui/confirm.svelte.ts';
	import { deletePayments, settleDebts } from '#lib/data.ts';
	import { today } from '#lib/common/dates.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { tryTo } from '#lib/ui/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from '../people/Avatar.svelte';
	import EachBalance from './EachBalance.svelte';
	import Logo from '../ui/Logo.svelte';
	import Rich, { plain } from '../ui/Rich.svelte';
	import ShareAccounts from '../groups/ShareAccounts.svelte';

	interface Props {
		group: Group;
		people: Person[];
		balances: Map<string, number>;
		debts: Paid[];
		me?: Person;
		expenses: Expense[];
		payments: Payment[];
		/** Their real name, yours too: it's the one shown in what gets shared. */
		fullNameOf: (id: string) => string;
	}
	let { group, people, balances, debts, me, expenses, payments, fullNameOf }: Props = $props();

	const newPayment = $derived(resolve('/groups/[id]/payments/[paymentId]', { id: group.id, paymentId: 'new' }));
	const started = $derived(expenses.length + payments.length > 0);

	const byId = $derived(new Map(people.map((p) => [p.id, p])));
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

	/** One tap and it's paid. If it was by accident, it can be undone from the toast. */
	async function settle(paid: Paid[], done: string) {
		if (saving) return; // a double tap doesn't record two payments
		saving = true;
		await tryTo(async () => {
			const ids = await settleDebts(group, paid, today());
			toast.show(done, () => deletePayments(ids));
		});
		saving = false;
	}

	async function settleAll() {
		// What the dialog shows is what gets recorded, even if a change arrives in the meantime.
		const shown = debts;
		const yes = await confirmAction({
			title: m.balances_settle_title(),
			text: m.balances_settle_text(),
			lines: shown.map(line),
			action: m.balances_settle(),
			danger: false
		});
		if (yes) await settle(shown, m.payments_added({ count: shown.length }));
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
			<li class="row debt">
				{#if from}<Avatar person={from} {people} />{/if}
				<span class="grow">
					<Rich text={whoPays(debt)} />
					<br /><span class="num">{money(debt.amount)}</span>
				</span>
				{#if !group.archivedAt}
					<button
						aria-label={m.balances_mark({ from: nameOf(debt.from), to: nameOf(debt.to), amount: money(debt.amount) })}
						onclick={() => settle([debt], m.payment_added())}>{m.balances_paid()}</button
					>
				{/if}
			</li>
		{/each}
	</ul>
	{#if !group.archivedAt}
		<div class="more">
			{#if debts.length > 1}<button onclick={settleAll}>{m.balances_settle()}</button>{/if}
			<a class="button" href={newPayment}>{m.balances_other_payment()}</a>
		</div>
	{/if}

	<h2>{m.balances_each()}</h2>
	<EachBalance {people} {balances} {me} currency={group.currency} />
	{@render share()}
{:else}
	<div class="empty">
		<div class="mark"><Logo /></div>
		<p><strong>{started ? m.balances_even() : m.balances_empty()}</strong></p>
		<p class="muted">
			{started ? m.balances_even_text() : group.archivedAt ? m.balances_empty_archived() : m.balances_empty_text()}
		</p>
		{#if started && !group.archivedAt}
			<a class="button other" href={newPayment}>{m.balances_add_payment()}</a>
		{/if}
	</div>
	{#if started}{@render share()}{/if}
{/if}

<style>
	.share {
		margin-top: 1.4rem;
	}
	/* On a very narrow screen, the button goes below. */
	.debt {
		flex-wrap: wrap;
		row-gap: 0.4rem;
	}
	.debt > .grow {
		min-width: 7.5rem;
	}
	.debt > button {
		margin-left: auto;
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 0.6rem;
	}
	.more > * {
		text-align: center;
		flex: 1 0 auto;
		padding-inline: 0.8rem;
	}
	.other {
		margin-top: 0.75rem;
	}
</style>
