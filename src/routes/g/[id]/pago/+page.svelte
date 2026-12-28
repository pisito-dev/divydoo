<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { computeBalances, simplifyDebts } from '#lib/balances.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import BackToGroup from '#lib/components/BackToGroup.svelte';
	import PaymentForm from '#lib/components/PaymentForm.svelte';
	import { addPayment, db, deletePayment, isMe, updatePayment, watchGroup } from '#lib/data.ts';
	import { hasHistory, present } from '#lib/people.ts';
	import { toast } from '#lib/toast.svelte.ts';

	// ?editar= abre un pago ya apuntado.
	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
	const editing = $derived(page.url.searchParams.get('editar'));
	const payment = $derived($data?.payments.find((p) => p.id === editing));
	const debts = $derived.by(() => {
		if (!$data || editing) return [];
		const { people, expenses, payments } = $data;
		return simplifyDebts(computeBalances(people.map((p) => p.id), expenses, payments));
	});
	const back = $derived(`${resolve('/g/[id]', { id })}${editing ? '' : '?ver=saldos'}`);
	const leave = () => goto(back, { replace: true });
</script>

<main>
	<BackToGroup href={back} group={$data?.group} />
	<h1>{editing ? 'Editar pago' : 'Apuntar un pago'}</h1>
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
			onsave={async (input) => {
				if (payment) await updatePayment(payment.id, input);
				else {
					const paymentId = await addPayment(group, input);
					toast.show('Pago apuntado', () => deletePayment(paymentId));
				}
				await leave();
			}}
		/>
		{#if payment}
			<button
				class="link error wide"
				onclick={async () => {
					const yes = await confirmAction({
						title: '¿Eliminar este pago?',
						text: 'Se eliminará para todo el grupo y la deuda volverá a aparecer. No se puede deshacer.',
						action: 'Eliminar pago'
					});
					if (!yes) return;
					await deletePayment(payment.id);
					await leave();
				}}>Eliminar pago</button
			>
		{/if}
	{:else if $data}
		<p>No encuentro este pago.</p>
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.3rem;
	}
	button {
		margin-top: 1rem;
	}
</style>
