<!-- El formulario de un gasto nuevo en un grupo, y lo que pasa al guardarlo. -->
<script lang="ts" module>
	import type { ExpenseDraft } from './ExpenseForm.svelte';
	export type { ExpenseDraft };
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { createCatalog } from '#lib/category.ts';
	import { addExpense, deleteExpense, fillSeries, watchGroup } from '#lib/data.ts';
	import { categoryResult, track } from '#lib/events.ts';
	import { currentScreen } from '#lib/visits.ts';
	import { reveal } from '#lib/folded-months.svelte.ts';
	import { rememberGroup } from '#lib/last-group.ts';
	import { present } from '#lib/people.ts';
	import { markAdded } from '#lib/motion.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import ArchivedNotice from './ArchivedNotice.svelte';
	import ExpenseForm from './ExpenseForm.svelte';

	/** `from`: lo escrito antes de cambiar de grupo. */
	let { groupId, from }: { groupId: string; from?: ExpenseDraft } = $props();

	const data = $derived(watchGroup(groupId));
	const lastShares = $derived(
		$data?.expenses
			.filter((e) => e.splitMode === 'shares')
			.sort((a, b) => b.createdAt - a.createdAt)[0]?.shares
	);
	const expenseId = crypto.randomUUID();
	let form = $state<ExpenseForm>();
	export const draft = () => form?.draft();
</script>

{#if $data?.group?.archivedAt}
	<ArchivedNotice group={$data.group} members={$data.members} />
{:else if $data?.group}
	{const group = $derived($data.group)}
	{const catalog = $derived(createCatalog($data.categories, $data.expenses))}
	<ExpenseForm
		bind:this={form}
		{group}
		{from}
		people={present($data.people)}
		id={expenseId}
		{lastShares}
		{catalog}
		onsave={async (input, fill) => {
			// Antes de guardarlo: al apuntarlo, la app aprende de él.
			const result = categoryResult(catalog, input.title, input.category ?? '');
			await addExpense(group, expenseId, input);
			track('expense-added', { from: currentScreen() === '/expenses/new' ? 'home' : 'group' });
			track('category', { result });
			rememberGroup(group.id);
			reveal(group.id, input.date);
			markAdded(expenseId);
			const filled = fill ? await fillSeries(expenseId) : undefined;
			toast.show(filled?.count ? m.expenses_added({ count: filled.count + 1 }) : m.expense_added(), async () => {
				await filled?.undo();
				await deleteExpense(expenseId);
			});
			await goto(resolve('/groups/[id]/[[tab=tab]]', { id: group.id }), { replace: true });
		}}
	/>
{/if}
