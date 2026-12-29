<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createCatalog } from '#lib/category.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import ExpenseDetail from '#lib/components/ExpenseDetail.svelte';
	import ExpenseForm from '#lib/components/ExpenseForm.svelte';
	import { deleteExpense, updateExpense, watchGroup } from '#lib/data.ts';
	import { hasHistory, present } from '#lib/people.ts';

	const id = $derived(page.params.id ?? '');
	const expenseId = $derived(page.params.expenseId ?? '');
	const data = $derived(watchGroup(id));
	const expense = $derived($data?.expenses.find((e) => e.id === expenseId));
	const back = () => goto(resolve('/g/[id]', { id }), { replace: true });
</script>

<main>
	<BackLink href={resolve('/g/[id]', { id })} group={$data?.group} />
	<h1>{$data?.group?.archivedAt ? expense?.title || 'Gasto' : 'Editar gasto'}</h1>
	{#if $data?.group?.archivedAt && expense}
		<ExpenseDetail {expense} people={$data.people} category={createCatalog($data.categories, $data.expenses).of(expense)} />
		<ArchivedNotice group={$data.group} members={$data.members} />
	{:else if $data?.group && expense}
		<ExpenseForm
			group={$data.group}
			people={present($data.people, (id) => hasHistory(id, [expense], []))}
			id={expenseId}
			{expense}
			catalog={createCatalog(
				$data.categories,
				$data.expenses.filter((e) => e.id !== expenseId)
			)}
			onsave={async (input) => {
				await updateExpense(expenseId, input);
				await back();
			}}
		/>
		<a class="button wide repeat" href="{resolve('/g/[id]/nuevo', { id })}?repetir={expenseId}">Repetir gasto</a>
		<button
			class="link error wide"
			onclick={async () => {
				const yes = await confirmAction({
					title: `¿Eliminar ${expense.title || 'este gasto'}?`,
					text: 'Se eliminará para todo el grupo y cambiarán los saldos. No se puede deshacer.',
					action: 'Eliminar gasto'
				});
				if (!yes) return;
				await deleteExpense(expenseId);
				await back();
			}}>Eliminar gasto</button
		>
	{:else if $data}
		<p>No encuentro este gasto.</p>
	{/if}
</main>

<style>
	.repeat {
		margin-top: 0.7rem;
	}
	h1 {
		margin-top: 0.3rem;
	}
	button {
		margin-top: 1rem;
	}
</style>
