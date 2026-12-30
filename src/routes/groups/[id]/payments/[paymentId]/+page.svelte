<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { askDeletePayment } from '#lib/ask-delete.ts';
	import { computeBalances, simplifyDebts } from '#lib/balances.ts';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import PaymentForm from '#lib/components/PaymentForm.svelte';
	import { addPayment, db, deletePayment, isMe, updatePayment, watchGroup } from '#lib/data.ts';
	import { reveal } from '#lib/folded-months.svelte.ts';
	import { hasHistory, present } from '#lib/people.ts';
	import { markAdded } from '#lib/motion.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';

	// En payments/new se apunta uno; con otro id, se edita ese.
	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
	const editing = $derived(page.params.paymentId === 'new' ? '' : page.params.paymentId);
	const payment = $derived($data?.payments.find((p) => p.id === editing));
	const debts = $derived.by(() => {
		if (!$data || editing) return [];
		const { people, expenses, payments } = $data;
		return simplifyDebts(computeBalances(people.map((p) => p.id), expenses, payments));
	});
	const back = $derived(resolve('/groups/[id]/[[tab=tab]]', { id, tab: editing ? undefined : 'balances' }));
	const leave = () => goto(back, { replace: true });
</script>

<main>
	<BackLink href={back} group={$data?.group} />
	<h1>{editing ? m.payment_edit() : m.balances_add_payment()}</h1>
	{#if $data?.group?.archivedAt}
		<ArchivedNotice group={$data.group} members={$data.members} />
	{:else if $data?.group && (!editing || payment)}
		{const group = $derived($data.group)}
		<PaymentForm
			{group}
			people={present($data.people, (id) => hasHistory(id, [], payment ? [payment] : debts))}
			{payment}
			{debts}
			me={$data.people.find((p) => isMe(p, $user.email))}
			onsave={async (input, before = payment) => {
				if (before) await updatePayment(before.id, input, before);
				else {
					const paymentId = await addPayment(group, input);
					reveal(group.id, input.date);
					markAdded(paymentId);
					toast.show(m.payment_added(), () => deletePayment(paymentId));
				}
				await leave();
			}}
		/>
		{#if payment}
			<button
				class="link error wide"
				onclick={async () => {
					if (await askDeletePayment(payment.id)) await leave();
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
