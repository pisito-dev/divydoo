<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ExpenseForm from '#lib/components/ExpenseForm.svelte';
	import { addExpense, watchGroup } from '#lib/data.ts';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const expenseId = crypto.randomUUID();
</script>

<main>
	<a href={resolve('/g/[id]', { id })}>Volver al grupo</a>
	<h1>Nuevo gasto</h1>
	{#if $data?.group}
		{const group = $derived($data.group)}
		<ExpenseForm
			{group}
			people={$data.people}
			id={expenseId}
			onsave={async (input) => {
				await addExpense(group, expenseId, input);
				await goto(resolve('/g/[id]', { id }), { replaceState: true });
			}}
		/>
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.6rem;
	}
</style>
