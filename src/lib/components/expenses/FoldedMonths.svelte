<!-- Folded months, each with what was spent. Tapping them shows what's inside. -->
<script lang="ts">
	import type { Expense, Group } from '#lib/db.ts';
	import { isOpen, toggle } from '#lib/expenses/folded-months.svelte.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { spentIn, type Movement } from '#lib/expenses/movements.ts';
	import Arrow from '../ui/Arrow.svelte';
	import MonthRows from './MonthRows.svelte';

	interface Props {
		group: Group;
		/** "2026-12" and what belongs to that month. */
		months: [string, Movement[]][];
		/** All of the group's. */
		expenses: Expense[];
		nameOf: (month: string) => string;
	}
	let { group, months, expenses, nameOf }: Props = $props();
</script>

<ul class="list">
	{#each months as [month, entries] (month)}
		{const open = $derived(isOpen(group.id, month))}
		<li>
			<button class="row" aria-expanded={open} onclick={() => toggle(group.id, month)}>
				<span class="grow">{nameOf(month)}</span>
				<span class="num muted">{formatMoney(spentIn(entries), group.currency)}</span>
				<Arrow {open} />
			</button>
			{#if open}<ul class="inside"><MonthRows {group} {entries} {expenses} /></ul>{/if}
		</li>
	{/each}
</ul>

<style>
	.inside {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.inside > :global(li) {
		border-top: 1px solid var(--line);
	}
</style>
