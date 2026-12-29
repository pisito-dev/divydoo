<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createCatalog } from '#lib/category.ts';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import ExpenseForm from '#lib/components/ExpenseForm.svelte';
	import { addExpense, deleteExpense, fillSeries, watchGroup } from '#lib/data.ts';
	import { present } from '#lib/people.ts';
	import { toast } from '#lib/toast.svelte.ts';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const lastShares = $derived(
		$data?.expenses
			.filter((e) => e.splitMode === 'shares')
			.sort((a, b) => b.createdAt - a.createdAt)[0]?.shares
	);
	const expenseId = crypto.randomUUID();
</script>

<main>
	<BackLink href={resolve('/g/[id]', { id })} group={$data?.group} />
	<h1>Nuevo gasto</h1>
	{#if $data?.group?.archivedAt}
		<ArchivedNotice group={$data.group} members={$data.members} />
	{:else if $data?.group}
		{const group = $derived($data.group)}
		<ExpenseForm
			{group}
			people={present($data.people)}
			id={expenseId}
			{lastShares}
			catalog={createCatalog($data.categories, $data.expenses)}
			onsave={async (input, fill) => {
				await addExpense(group, expenseId, input);
				const filled = fill ? await fillSeries(expenseId) : undefined;
				toast.show(filled?.count ? `${filled.count + 1} gastos apuntados` : 'Gasto apuntado', async () => {
					await filled?.undo();
					await deleteExpense(expenseId);
				});
				await goto(resolve('/g/[id]', { id }), { replace: true });
			}}
		/>
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.3rem;
	}
</style>
