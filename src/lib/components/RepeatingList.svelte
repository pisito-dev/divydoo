<!-- Todos los gastos que se repiten, en una fila que se despliega. Sin ninguno, no sale. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { totalOf } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import { today } from '#lib/data.ts';
	import { dayLabel } from '#lib/dates.ts';
	import type { Expense, Group } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';
	import { nextOf, stoppedBy, type Repeat } from '#lib/repeat.js';
	import { everyText, stoppedText } from '#lib/repeat-text.ts';
	import CategoryTile from './CategoryTile.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		catalog: Catalog;
		/** Quienes ya no están en el grupo. */
		gone: Set<string>;
	}
	let { group, expenses, catalog, gone }: Props = $props();

	/** "1 ene", "hoy" o, si queda a más de un año, "1 ene 2029". */
	function when(date: string) {
		const near = Date.parse(date) - Date.parse(today()) < 360 * 86_400_000;
		const label = dayLabel(date, near);
		return /^\d/.test(label) ? { short: label, long: `el ${label}` } : { short: label.toLowerCase(), long: label.toLowerCase() };
	}
	const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);

	/** Primero los parados, que son los que piden algo; luego, por orden de llegada. */
	const items = $derived(
		expenses
			.filter((e): e is Expense & { repeat: Repeat } => Boolean(e.repeat))
			.map((e) => ({ expense: e, title: e.title || 'Gasto', stopped: stoppedBy(e, (id) => !gone.has(id)), next: when(e.repeat.next) }))
			.sort((a, b) => Number(Boolean(b.stopped)) - Number(Boolean(a.stopped)) || a.expense.repeat.next.localeCompare(b.expense.repeat.next))
	);
	const first = $derived(items[0]);
</script>

{#if first}
	<details class="list">
		<summary class="row">
			<span class="tile"><Icon name="repeat" /></span>
			<span class="grow">
				{items.length === 1 ? '1 gasto se repite' : `${items.length} gastos se repiten`}
				{#if first.stopped}
					<span class="sub error">{first.title}: {stoppedText[first.stopped].toLowerCase()}</span>
				{:else}
					<span class="sub">El siguiente, {first.title} {first.next.long}</span>
				{/if}
			</span>
			<span class="arrow muted"><Icon name="chevron-right" /></span>
		</summary>
		<ul>
			{#each items as { expense, title, stopped, next } (expense.id)}
				<li>
					<a class="row" href={resolve('/g/[id]/gasto/[expenseId]', { id: group.id, expenseId: expense.id })}>
						<CategoryTile category={catalog.of(expense)} />
						<span class="grow">
							{title}
							{#if stopped}<span class="sub error">{stoppedText[stopped]}</span>
							{:else}<span class="sub">{sentence(everyText(expense.repeat))} · {next.short}</span>{/if}
						</span>
						<strong class="num">{formatMoney(totalOf(nextOf(expense).splits), group.currency)}</strong>
						<span class="muted"><Icon name="chevron-right" /></span>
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
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		border-top: 1px solid var(--line);
	}
	.sub.error {
		color: var(--minus);
	}
</style>
