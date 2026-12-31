<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { askDeleteExpense, askDeletePayment } from '#lib/ask-delete.ts';
	import type { Catalog } from '#lib/category.ts';
	import { monthLabel } from '#lib/dates.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { foldMonths, isOpen, toggle } from '#lib/folded-months.svelte.ts';
	import { formatMoney } from '#lib/money.ts';
	import { arrive, makeRoom } from '#lib/motion.ts';
	import { tryTo } from '#lib/try-to.ts';
	import { byMonth, movementsOf, spentIn, type Movement } from '#lib/movements.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from './Arrow.svelte';
	import ExpenseRow from './ExpenseRow.svelte';
	import Logo from './Logo.svelte';
	import PaymentRow from './PaymentRow.svelte';
	import SwipeRow from './SwipeRow.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		payments: Payment[];
		me?: Person;
		catalog: Catalog;
		/** Encima ya sale la tarjeta de invitar: aquí basta con el texto. */
		waiting?: boolean;
		nameOf: (id: string) => string;
		/** Quienes ya no están en el grupo. */
		gone?: Set<string>;
		/** Al buscar, los gastos que se enseñan y las palabras que se señalan. `expenses` sigue llevando todos. */
		found?: Expense[];
		words?: string[];
	}
	let { group, expenses, payments, me, catalog, waiting = false, nameOf, gone = new Set(), found, words = [] }: Props = $props();

	const months = $derived(byMonth(movementsOf(found ?? expenses, payments, { me, catalog, nameOf, gone, words })));
	/** Al buscar se ve todo lo encontrado. */
	const folds = $derived(found ? { shown: [...months.keys()], recent: [], older: [] } : foldMonths([...months.keys()]));
	const spent = (which: string[]) => spentIn(which.flatMap((month) => months.get(month) ?? []));
	const money = (amount: number) => formatMoney(amount, group.currency);

	/** Pregunta lo mismo que el botón de borrar de cada pantalla. */
	async function remove({ kind, id }: Movement) {
		if (kind === 'payments') return tryTo(() => askDeletePayment(id));
		const expense = expenses.find((e) => e.id === id);
		if (expense) await tryTo(() => askDeleteExpense(expense, expenses));
	}
</script>

{#snippet rows(month: string)}
	{#each months.get(month) ?? [] as entry (entry.id)}
		<li transition:makeRoom={{ still: Boolean(found) }} {@attach arrive(entry.id)}>
			<SwipeRow ondelete={group.archivedAt ? undefined : () => remove(entry)}>
				{#if entry.kind === 'expenses'}
					<ExpenseRow {entry} groupId={group.id} currency={group.currency} searching={Boolean(found)} {words} />
				{:else}
					<PaymentRow
						{entry}
						currency={group.currency}
						href={group.archivedAt ? undefined : resolve('/groups/[id]/payments/[paymentId]', { id: group.id, paymentId: entry.id })}
					/>
				{/if}
			</SwipeRow>
		</li>
	{/each}
{/snippet}

{#snippet fold(period: string, name: string, months: string[], inside: Snippet<[string]>)}
	{const open = $derived(isOpen(group.id, period))}
	<li>
		<button class="row" aria-expanded={open} onclick={() => toggle(group.id, period)}>
			<span class="grow">{name}</span>
			<span class="num muted">{money(spent(months))}</span>
			<Arrow {open} />
		</button>
		{#if open}<ul class="inside">{@render inside(period)}</ul>{/if}
	</li>
{/snippet}
{#snippet monthsOf(year: string)}
	{#each folds.older.find(([y]) => y === year)?.[1] ?? [] as month (month)}
		{@render fold(month, monthLabel(month, false), [month], rows)}
	{/each}
{/snippet}

{#each folds.shown as month (month)}
	<h2>{monthLabel(month)}</h2>
	<ul class="list">{@render rows(month)}</ul>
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
	<ul class="list">
		{#each folds.recent as month (month)}{@render fold(month, monthLabel(month), [month], rows)}{/each}
	</ul>
{/if}
{#if folds.older.length}
	<h2>{m.list_older_years()}</h2>
	<ul class="list">
		{#each folds.older as [year, months] (year)}{@render fold(year, year, months, monthsOf)}{/each}
	</ul>
{/if}

<style>
	h2 {
		margin: 1.4rem 0 0.5rem;
		color: var(--muted);
	}
	.inside {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.inside > :global(li) {
		border-top: 1px solid var(--line);
	}
	/* Los meses de un año, dentro de él. */
	.inside button.row {
		padding-left: 2rem;
		background: var(--bg);
	}
</style>
