<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createCatalog } from '#lib/category.ts';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import ExpenseDetail from '#lib/components/ExpenseDetail.svelte';
	import ExpenseForm from '#lib/components/ExpenseForm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { fillSeries, updateExpense, watchGroup } from '#lib/data.ts';
	import { dayLabel } from '#lib/dates.ts';
	import { askDeleteExpense } from '#lib/delete-expense.ts';
	import { hasHistory, present } from '#lib/people.ts';
	import { toast } from '#lib/toast.svelte.ts';

	const id = $derived(page.params.id ?? '');
	const expenseId = $derived(page.params.expenseId ?? '');
	const data = $derived(watchGroup(id));
	const expense = $derived($data?.expenses.find((e) => e.id === expenseId));
	/** Si ya salió el siguiente, la repetición la lleva ese. */
	const repeating = $derived($data?.expenses.find((e) => e.repeat && e.series === expense?.series && e.id !== expenseId));
	/** Si se abrió desde el buscador, se vuelve a lo encontrado. */
	const group = $derived(resolve('/g/[id]', { id }) + (page.url.searchParams.has('buscar') ? '?buscar' : ''));
	const back = () => goto(group, { replace: true });
</script>

<main>
	<BackLink href={group} group={$data?.group} />
	<h1>{$data?.group?.archivedAt ? expense?.title || 'Gasto' : 'Editar gasto'}</h1>
	<!-- Los dos gastos son casi iguales: sin esto no se nota que se ha cambiado de uno a otro. -->
	{#if expense?.repeat && page.url.searchParams.has('ultimo')}
		<div class="jumped" role="status">
			<Icon name="repeat" />
			<p><strong>Este es el último gasto ({dayLabel(expense.date).toLowerCase()})</strong><br />Para pararlo, apaga «Se repite».</p>
		</div>
	{/if}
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
	.jumped {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		margin: 0.8rem 0 1.2rem;
		padding: 0.8rem 0.9rem;
		border-radius: var(--radius);
		background: var(--brand);
		color: var(--on-brand);
	}
	.jumped p {
		margin: 0;
	}
	h1 {
		margin-top: 0.3rem;
	}
	button {
		margin-top: 1rem;
	}
</style>
