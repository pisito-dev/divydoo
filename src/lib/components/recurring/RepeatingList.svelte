<!-- Every repeating expense, in a row that unfolds. With none, it isn't shown. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { totalOf } from '#lib/money/balances.ts';
	import type { Catalog } from '#lib/expenses/category.ts';
	import { dayLabel, isNamedDay, today } from '#lib/common/dates.ts';
	import type { Expense, Group } from '#lib/db.ts';
	import { capitalize } from '#lib/common/locale.svelte.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { nextOf, stoppedBy, type Repeat } from '#lib/recurring/repeat.js';
	import { everyText, stoppedText } from '#lib/recurring/repeat-text.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import CategoryTile from '../categories/CategoryTile.svelte';
	import Icon from '../ui/Icon.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		catalog: Catalog;
		/** Those no longer in the group. */
		gone: Set<string>;
	}
	let { group, expenses, catalog, gone }: Props = $props();

	/** "1 Jan", "today" or, if it's over a year away, "1 Jan 2029". */
	function when(date: string) {
		const near = Date.parse(date) - Date.parse(today()) < 360 * 86_400_000;
		const label = dayLabel(date, near);
		return isNamedDay(date) ? label.toLowerCase() : label;
	}
	const nextText = (title: string, date: string) =>
		isNamedDay(date) ? m.repeating_next_day({ title, day: when(date) }) : m.repeating_next_on({ title, date: when(date) });

	/** Stopped ones first, since they need attention; then, in order of arrival. */
	const items = $derived(
		expenses
			.filter((e): e is Expense & { repeat: Repeat } => Boolean(e.repeat))
			.map((e) => ({ expense: e, title: e.title || m.expense_untitled(), stopped: stoppedBy(e, (id) => !gone.has(id)), next: when(e.repeat.next) }))
			.sort((a, b) => Number(Boolean(b.stopped)) - Number(Boolean(a.stopped)) || a.expense.repeat.next.localeCompare(b.expense.repeat.next))
	);
	const first = $derived(items[0]);
</script>

{#if first}
	<details class="list">
		<summary class="row">
			<span class="tile"><Icon name="repeat" /></span>
			<span class="grow">
				{m.repeating_count({ count: items.length })}
				{#if first.stopped}
					<span class="sub error">{first.title}: {stoppedText[first.stopped]().toLowerCase()}</span>
				{:else}
					<span class="sub">{nextText(first.title, first.expense.repeat.next)}</span>
				{/if}
			</span>
			<Arrow />
		</summary>
		<ul>
			{#each items as { expense, title, stopped, next } (expense.id)}
				<li>
					<a class="row" href={resolve('/groups/[id]/expenses/[expenseId]', { id: group.id, expenseId: expense.id })}>
						<CategoryTile category={catalog.of(expense)} />
						<span class="grow">
							{title}
							{#if stopped}<span class="sub error">{stoppedText[stopped]()}</span>
							{:else}<span class="sub">{capitalize(everyText(expense.repeat))} · {next}</span>{/if}
						</span>
						<strong class="num">{formatMoney(totalOf(nextOf(expense).splits), group.currency)}</strong>
						<Arrow go />
					</a>
				</li>
			{/each}
		</ul>
	</details>
{/if}

<style>
	details {
		margin-top: 1rem;
	}
	.sub.error {
		color: var(--minus);
	}
</style>
