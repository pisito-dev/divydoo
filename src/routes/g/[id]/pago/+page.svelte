<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import PaymentForm from '#lib/components/PaymentForm.svelte';
	import { addPayment, db, deletePayment, isMe, updatePayment, watchGroup } from '#lib/data.ts';
	import { toast } from '#lib/toast.svelte.ts';

	// ?de=&a=&importe= propone una deuda. ?editar= abre un pago ya apuntado.
	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
	const query = $derived(page.url.searchParams);
	const editing = $derived(query.get('editar'));
	const payment = $derived($data?.payments.find((p) => p.id === editing));
	const debt = $derived(
		query.get('de') && query.get('a')
			? { from: query.get('de') ?? '', to: query.get('a') ?? '', amount: Number(query.get('importe')) || 0 }
			: undefined
	);
	const back = $derived(`${resolve('/g/[id]', { id })}${editing ? '' : '?ver=saldos'}`);
	const leave = () => goto(back, { replaceState: true });
</script>

<main>
	<a href={back}>Volver al grupo</a>
	<h1>{editing ? 'Editar pago' : 'Apuntar un pago'}</h1>
	{#if $data?.group && (!editing || payment)}
		{const group = $derived($data.group)}
		<PaymentForm
			{group}
			people={$data.people}
			{payment}
			{debt}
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
						title: '¿Borrar este pago?',
						text: 'Se borrará para todo el grupo y la deuda volverá a aparecer. No se puede deshacer.',
						action: 'Borrar pago'
					});
					if (!yes) return;
					await deletePayment(payment.id);
					await leave();
				}}>Borrar pago</button
			>
		{/if}
	{:else if $data}
		<p>No encuentro este pago.</p>
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.6rem;
	}
	button {
		margin-top: 1rem;
	}
</style>
