<!-- The form for a new expense in a group, and what happens when it's saved. -->
<script lang="ts" module>
	import type { ExpenseDraft } from './ExpenseForm.svelte';
	export type { ExpenseDraft };
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import { createCatalog } from '#lib/expenses/category.ts';
	import { addExpense, addSeries, deleteExpense, watchGroup } from '#lib/data.ts';
	import { categoryResult, track } from '#lib/stats/events.ts';
	import { currentScreen } from '#lib/stats/visits.ts';
	import { reveal } from '#lib/expenses/folded-months.svelte.ts';
	import { listUrl } from '#lib/expenses/list-url.ts';
	import { rememberGroup } from '#lib/groups/last-group.ts';
	import { present } from '#lib/people/people.ts';
	import { markAdded } from '#lib/ui/motion.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
	import ArchivedNotice from '../groups/ArchivedNotice.svelte';
	import ExpenseForm from './ExpenseForm.svelte';

	/** `from`: what was typed before switching groups. */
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
			// Before saving: once it's added, the app learns from it.
			const result = categoryResult(catalog, input.title, input.category ?? '');
			const filled = fill ? await addSeries(group, expenseId, input) : undefined;
			if (!fill) await addExpense(group, expenseId, input);
			track('expense-added', { from: currentScreen() === '/expenses/new' ? 'home' : 'group' });
			track('category', { result });
			rememberGroup(group.id);
			reveal(group.id, input.date);
			markAdded(expenseId);
			toast.show(filled?.count ? m.expenses_added({ count: filled.count + 1 }) : m.expense_added(), async () => {
				await filled?.undo();
				await deleteExpense(expenseId);
			});
			await goto(listUrl(group.id, input.date, $data), { replace: true });
		}}
	/>
{/if}
