<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Catalog } from '#lib/expenses/category.ts';
	import { monthLabel } from '#lib/common/dates.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { foldMonths } from '#lib/expenses/folded-months.svelte.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { byMonth, movementsOf, spentIn } from '#lib/expenses/movements.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import FoldedMonths from './FoldedMonths.svelte';
	import Logo from '../ui/Logo.svelte';
	import MonthRows from './MonthRows.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		payments: Payment[];
		me?: Person;
		catalog: Catalog;
		/** The invite card already shows above: the text is enough here. */
		waiting?: boolean;
		nameOf: (id: string) => string;
		/** Those no longer in the group. */
		gone?: Set<string>;
		/** When searching, the expenses to show and the words to highlight. `expenses` still has all of them. */
		found?: Expense[];
		words?: string[];
		monthName?: (month: string) => string;
	}
	let { group, expenses, payments, me, catalog, waiting = false, nameOf, gone = new Set(), found, words = [], monthName = (month) => monthLabel(month) }: Props = $props();

	const months = $derived(byMonth(movementsOf(found ?? expenses, payments, { me, catalog, nameOf, gone, words })));
	/** When searching, everything found is shown. */
	const folds = $derived(found ? { shown: [...months.keys()], recent: [], older: [] } : foldMonths([...months.keys()]));
	const entriesOf = (month: string) => months.get(month) ?? [];
</script>

{#each folds.shown as month (month)}
	<h2>{monthName(month)}</h2>
	<ul class="list"><MonthRows {group} {expenses} entries={entriesOf(month)} searching={Boolean(found)} {words} /></ul>
{:else}
	<div class="empty">
		{#if !waiting}<div class="mark"><Logo /></div>{/if}
		{#if group.archivedAt}
			<p><strong>{m.list_empty_archived()}</strong></p>
		{:else}
			<p><strong>{m.list_empty()}</strong></p>
			<p class="muted">{waiting ? m.list_empty_waiting() : m.list_empty_text()}</p>
		{/if}
	</div>
{/each}
{#if folds.recent.length}
	<h2>{m.list_older_months()}</h2>
	<FoldedMonths {group} {expenses} months={folds.recent.map((month) => [month, entriesOf(month)])} nameOf={(month) => monthLabel(month)} />
{/if}
{#if folds.older.length}
	<h2>{m.list_older_years()}</h2>
	<ul class="list">
		{#each folds.older as [year, months] (year)}
			<li>
				<a class="row" href={resolve('/groups/[id]/years/[year]', { id: group.id, year })}>
					<span class="grow">{year}</span>
					<span class="num muted">{formatMoney(spentIn(months.flatMap(entriesOf)), group.currency)}</span>
					<Arrow go />
				</a>
			</li>
		{/each}
	</ul>
{/if}

<style>
	h2 {
		margin: 1.4rem 0 0.5rem;
		color: var(--muted);
	}
</style>
