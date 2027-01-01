<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { askDeletePayment } from '#lib/expenses/ask-delete.ts';
	import { computeBalances, simplifyDebts } from '#lib/money/balances.ts';
	import ArchivedNotice from '#lib/components/groups/ArchivedNotice.svelte';
	import PaymentForm from '#lib/components/money/PaymentForm.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import { addPayment, currentUser, deletePayment, isMe, updatePayment, watchGroup } from '#lib/data.ts';
	import { reveal } from '#lib/expenses/folded-months.svelte.ts';
	import { listUrl } from '#lib/expenses/list-url.ts';
	import { hasHistory, present } from '#lib/people/people.ts';
	import { markAdded } from '#lib/ui/motion.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';

	// On payments/new one is recorded; with any other id, that one is edited.
	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const editing = $derived(page.params.paymentId === 'new' ? '' : page.params.paymentId);
	const payment = $derived($data?.payments.find((p) => p.id === editing));
	const debts = $derived.by(() => {
		if (!$data || editing) return [];
		const { people, expenses, payments } = $data;
		return simplifyDebts(computeBalances(people.map((p) => p.id), expenses, payments));
	});
	/** A new one is recorded from the balances. The others are opened from the list. */
	const back = (date = '') => (editing ? listUrl(id, date, $data) : resolve('/groups/[id]/[[tab=tab]]', { id, tab: 'balances' }));
	const leave = (date: string) => goto(back(date), { replace: true });
</script>

<main>
	<ScreenTitle title={editing ? m.payment_edit() : m.balances_add_payment()} href={back(payment?.date)} group={$data?.group} />
	{#if $data?.group?.archivedAt}
		<ArchivedNotice group={$data.group} members={$data.members} />
	{:else if $data?.group && (!editing || payment)}
		{const group = $derived($data.group)}
		<!-- A tapped notification can go from one payment to another: it is another form. -->
		{#key editing}
			<PaymentForm
				{group}
				people={present($data.people, (id) => hasHistory(id, [], payment ? [payment] : debts))}
				{payment}
				{debts}
				me={$data.people.find((p) => isMe(p, $currentUser.email))}
				onsave={async (input, before = payment) => {
					if (before) await updatePayment(before.id, input, before);
					else {
						const paymentId = await addPayment(group, input);
						reveal(group.id, input.date);
						markAdded(paymentId);
						toast.show(m.payment_added(), () => deletePayment(paymentId));
					}
					await leave(input.date);
				}}
			/>
		{/key}
		{#if payment}
			<button
				class="link error wide"
				onclick={async () => {
					const { id, date } = payment; // afterwards it no longer exists
					if (await askDeletePayment(id)) await leave(date);
				}}>{m.delete_payment()}</button
			>
		{/if}
	{:else if $data}
		<p>{m.payment_missing()}</p>
	{/if}
</main>

<style>
	button {
		margin-top: 1rem;
	}
</style>
