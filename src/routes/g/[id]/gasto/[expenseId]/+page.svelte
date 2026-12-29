<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createCatalog } from '#lib/category.ts';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import ExpenseDetail from '#lib/components/ExpenseDetail.svelte';
	import ExpenseForm from '#lib/components/ExpenseForm.svelte';
	import { fillSeries, updateExpense, watchGroup } from '#lib/data.ts';
	import { askDeleteExpense } from '#lib/delete-expense.ts';
	import { hasHistory, present } from '#lib/people.ts';
	import { toast } from '#lib/toast.svelte.ts';

	const id = $derived(page.params.id ?? '');
	const expenseId = $derived(page.params.expenseId ?? '');
	const data = $derived(watchGroup(id));
	const expense = $derived($data?.expenses.find((e) => e.id === expenseId));
	/** Si ya salió el siguiente, la repetición la lleva ese. */
	const repeating = $derived($data?.expenses.find((e) => e.repeat && e.series === expense?.series && e.id !== expenseId));
	const back = () => goto(resolve('/g/[id]', { id }), { replace: true });
</script>

<main>
	<BackLink href={resolve('/g/[id]', { id })} group={$data?.group} />
	<h1>{$data?.group?.archivedAt ? expense?.title || 'Gasto' : 'Editar gasto'}</h1>
	{#if $data?.group?.archivedAt && expense}
		<ExpenseDetail {expense} people={$data.people} category={createCatalog($data.categories, $data.expenses).of(expense)} />
		<ArchivedNotice group={$data.group} members={$data.members} />
	{:else if $data?.group && expense}
		<!-- Desde uno de la serie se salta al último: es otro formulario. -->
		{#key expenseId}
			<ExpenseForm
				group={$data.group}
				people={present($data.people, (id) => hasHistory(id, [expense], []))}
				id={expenseId}
				{expense}
				{repeating}
				catalog={createCatalog(
					$data.categories,
					$data.expenses.filter((e) => e.id !== expenseId)
				)}
				onsave={async (input, fill) => {
					await updateExpense(expenseId, input);
					if (fill) {
						const { count, undo } = await fillSeries(expenseId);
						if (count) toast.show(count === 1 ? 'Otro gasto apuntado' : `${count} gastos más apuntados`, undo);
					}
					await back();
				}}
			/>
		{/key}
		<button
			class="link error wide"
			onclick={async () => {
				if (!(await askDeleteExpense(expense, $data.expenses))) return;
				await back();
			}}>Eliminar gasto</button
		>
	{:else if $data}
		<p>No encuentro este gasto.</p>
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
