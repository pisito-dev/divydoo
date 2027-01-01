<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { askDeleteExpense } from '#lib/expenses/ask-delete.ts';
	import { createCatalog } from '#lib/expenses/category.ts';
	import ArchivedNotice from '#lib/components/groups/ArchivedNotice.svelte';
	import ExpenseDetail from '#lib/components/expenses/ExpenseDetail.svelte';
	import ExpenseForm from '#lib/components/expenses/ExpenseForm.svelte';
	import Icon from '#lib/components/ui/Icon.svelte';
	import Rich from '#lib/components/ui/Rich.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import { currentUser, fillSeries, isMe, updateExpense, watchGroup } from '#lib/data.ts';
	import { dayLabel, isNamedDay } from '#lib/common/dates.ts';
	import { listUrl } from '#lib/expenses/list-url.ts';
	import { hasHistory, present } from '#lib/people/people.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { isRepeating } from '#lib/recurring/include.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const expenseId = $derived(page.params.expenseId ?? '');
	const data = $derived(watchGroup(id));
	const expense = $derived($data?.expenses.find((e) => e.id === expenseId));
	/** If the next one already came out, that one carries the repetition. */
	const repeating = $derived($data?.expenses.filter(isRepeating).find((e) => e.series === expense?.series && e.id !== expenseId));
	/** To where it shows in the list. If it was opened from the search, to the results. */
	function listOf(date = '') {
		const year = page.url.searchParams.get('search');
		if (year === null) return listUrl(id, date, $data);
		return `${year ? resolve('/groups/[id]/years/[year]', { id, year }) : resolve('/groups/[id]/[[tab=tab]]', { id })}?search`;
	}
	const leave = (date: string) => goto(listOf(date), { replace: true });
</script>

<main>
	<ScreenTitle
		title={$data?.group?.archivedAt ? expense?.title || m.expense_untitled() : m.expense_edit()}
		href={listOf(expense?.date)}
		group={$data?.group}
	/>
	<!-- Both expenses are almost the same: without this it isn't noticeable that one was swapped for the other. -->
	{#if expense?.repeat && page.url.searchParams.has('last')}
		<div class="jumped" role="status">
			<Icon name="repeat" />
			<p><Rich text={m.expense_is_last({ day: isNamedDay(expense.date) ? dayLabel(expense.date).toLowerCase() : dayLabel(expense.date) })} /></p>
		</div>
	{/if}
	{#if $data?.group?.archivedAt && expense}
		<ExpenseDetail {expense} people={$data.people} me={$data.people.find((p) => isMe(p, $currentUser.email))} category={createCatalog($data.categories, $data.expenses).of(expense)} />
		<ArchivedNotice group={$data.group} members={$data.members} />
	{:else if $data?.group && expense}
		<!-- From one in the series you jump to the last: it's another form. -->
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
				onsave={async (input, fill, before = expense) => {
					await updateExpense(expenseId, input, before);
					if (fill) {
						const { count, undo } = await fillSeries(expenseId);
						if (count) toast.show(m.expenses_filled({ count }), undo);
					}
					await leave(input.date);
				}}
			/>
		{/key}
		<button
			class="link error wide"
			onclick={async () => {
				const { date } = expense; // afterwards it no longer exists
				if (await askDeleteExpense(expense, $data.expenses)) await leave(date);
			}}>{m.delete_expense()}</button
		>
	{:else if $data}
		<p>{m.expense_missing()}</p>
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
	button {
		margin-top: 1rem;
	}
</style>
