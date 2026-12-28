<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { learn } from '#lib/category.ts';
	import ExpenseForm from '#lib/components/ExpenseForm.svelte';
	import { setDeleted, updateExpense, watchGroup } from '#lib/data.ts';
	import { toast } from '#lib/toast.svelte.ts';

	const id = $derived(page.params.id ?? '');
	const expenseId = $derived(page.params.expenseId ?? '');
	const data = $derived(watchGroup(id));
	const expense = $derived($data?.expenses.find((e) => e.id === expenseId));
	const back = () => goto(resolve('/g/[id]', { id }), { replaceState: true });
</script>

<main>
	<a href={resolve('/g/[id]', { id })}>Volver al grupo</a>
	<h1>Editar gasto</h1>
	{#if $data?.group && expense}
		<ExpenseForm
			group={$data.group}
			people={$data.people}
			id={expenseId}
			{expense}
			learned={learn($data.expenses.filter((e) => e.id !== expenseId))}
			onsave={async (input) => {
				await updateExpense(expenseId, input);
				await back();
			}}
		/>
		<button
			class="link error wide"
			onclick={async () => {
				const deletedId = expenseId;
				await setDeleted('expenses', deletedId, true);
				toast.show('Gasto borrado', () => setDeleted('expenses', deletedId, false));
				await back();
			}}>Borrar gasto</button
		>
	{:else if $data}
		<p>No encuentro este gasto.</p>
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
