<script lang="ts">
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import { askDeleteExpense, askDeletePayment } from '#lib/ask-delete.ts';
	import { totalOf } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import { dayLabel, monthLabel } from '#lib/dates.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { foldMonths, isOpen, toggle } from '#lib/folded-months.svelte.ts';
	import { highlight } from '#lib/search.ts';
	import { formatMoney } from '#lib/money.ts';
	import { originalOf } from '#lib/rates.ts';
	import { stoppedBy } from '#lib/repeat.js';
	import { stoppedText } from '#lib/repeat-text.ts';
	import { arrive, makeRoom } from '#lib/motion.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CategoryTile from './CategoryTile.svelte';
	import CountedMoney from './CountedMoney.svelte';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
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

	const all = $derived(
		[
			...(found ?? expenses).map((e) => ({
				kind: 'expenses' as const,
				id: e.id,
				date: e.date,
				createdAt: e.createdAt,
				category: catalog.of(e),
				title: e.title || m.expense_untitled(),
				// Se lee dentro del gasto. Aquí, solo si explica por qué ha salido al buscar.
				note: e.note && highlight(e.note, words).some((part) => part.hit) ? e.note : '',
				repeats: Boolean(e.repeat),
				stopped: e.repeat ? stoppedBy(e, (id) => !gone.has(id)) : undefined,
				detail: e.paidBy === me?.id ? m.paid_by_you() : m.paid_by({ name: nameOf(e.paidBy) }),
				amount: totalOf(e.splits),
				original: originalOf(e, totalOf(e.splits)),
				share: me ? (e.splits[me.id] ?? 0) : undefined
			})),
			...payments.map((p) => ({
				kind: 'payments' as const,
				id: p.id,
				date: p.date,
				createdAt: p.createdAt,
				title:
					p.from === me?.id
						? m.payment_you_paid({ name: nameOf(p.to) })
						: p.to === me?.id
							? m.payment_paid_you({ name: nameOf(p.from) })
							: m.payment_paid({ from: nameOf(p.from), to: nameOf(p.to) }),
				detail: m.payment(),
				amount: p.amount,
				share: undefined
			}))
		].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
	);
	// Sin Map.groupBy: en iPhones algo antiguos no existe.
	const months = $derived.by(() => {
		const byMonth = new Map<string, typeof all>();
		for (const entry of all) {
			const month = entry.date.slice(0, 7);
			const entries = byMonth.get(month);
			if (entries) entries.push(entry);
			else byMonth.set(month, [entry]);
		}
		return byMonth;
	});
	/** Al buscar se ve todo lo encontrado. */
	const folds = $derived(found ? { shown: [...months.keys()], recent: [], older: [] } : foldMonths([...months.keys()]));
	/** Lo gastado en esos meses. Los pagos no son gastos. */
	const spent = (which: string[]) =>
		which
			.flatMap((month) => months.get(month) ?? [])
			.reduce((sum, entry) => sum + (entry.kind === 'expenses' ? entry.amount : 0), 0);
	const money = (amount: number) => formatMoney(amount, group.currency);

	/** Pregunta lo mismo que el botón de borrar de cada pantalla. */
	async function remove({ kind, id }: (typeof all)[number]) {
		if (kind === 'payments') return askDeletePayment(id);
		const expense = expenses.find((e) => e.id === id);
		if (expense) await askDeleteExpense(expense, expenses);
	}
</script>

{#snippet marked(text: string)}{#each highlight(text, words) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}{/snippet}

<!-- La marca va pegada a la última palabra, para que no caiga sola a otra línea. -->
{#snippet repeated(title: string)}
	{const cut = $derived(title.lastIndexOf(' ') + 1)}
	{@render marked(title.slice(0, cut))}<span class={{ together: title.length - cut < 20 }}
		>{@render marked(title.slice(cut))}<span class="repeats" role="img" aria-label={m.expense_repeats()}><Icon name="repeat" /></span></span
	>
{/snippet}

{#snippet payment(entry: (typeof all)[number])}
	<span class="tile"><Icon name="payment" /></span>
	<span class="grow"><strong>{entry.title}</strong><br /><span class="small muted">{entry.detail} · {dayLabel(entry.date, true)}</span></span>
	<strong class="num"><CountedMoney id={entry.id} value={entry.amount} currency={group.currency} /></strong>
{/snippet}

{#snippet rows(month: string)}
	{#each months.get(month) ?? [] as entry (entry.id)}
		<li transition:makeRoom={{ still: Boolean(found) }} {@attach arrive(entry.id)}>
			<SwipeRow ondelete={group.archivedAt ? undefined : () => remove(entry)}>
				{#if entry.kind === 'expenses'}
					<a class="row" href="{resolve('/groups/[id]/expenses/[expenseId]', { id: group.id, expenseId: entry.id })}{found ? '?search' : ''}">
						<CategoryTile category={entry.category} />
						<span class="grow"><strong>{#if entry.repeats}{@render repeated(entry.title)}{:else}{@render marked(entry.title)}{/if}</strong><br /><span class="small muted">{entry.detail} · {dayLabel(entry.date, true)}</span>
							{#if entry.stopped}<span class="stopped small">{stoppedText[entry.stopped]()}</span>{/if}
							{#if entry.note}<span class="note small muted">{@render marked(entry.note)}</span>{/if}</span
						>
						<span class="end num">
							<strong><CountedMoney id={entry.id} value={entry.amount} currency={group.currency} /></strong>
							{#if entry.original}<br /><span class="small muted">{formatMoney(entry.original.amount, entry.original.currency)}</span>{/if}
							{#if entry.share !== undefined}
								<br /><span class="small muted">{#if entry.share}{m.expense_your_share()} <CountedMoney id="{entry.id}:share" value={entry.share} currency={group.currency} />{:else}{m.expense_not_in()}{/if}</span>
							{/if}
						</span>
					</a>
				{:else}
					{#if group.archivedAt}
						<div class="row">{@render payment(entry)}</div>
					{:else}
						<a class="row" href="{resolve('/groups/[id]/payments/[paymentId]', { id: group.id, paymentId: entry.id })}">{@render payment(entry)}</a>
					{/if}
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
			<span class={['arrow', 'muted', { open }]}><Icon name="chevron-right" /></span>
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
	.tile {
		background: light-dark(#e6f3ee, #24413a);
		color: light-dark(#3b7a66, #9fcfbf);
	}
	.note {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		font-style: italic;
	}
	.stopped {
		display: block;
		color: var(--minus);
	}
	.together {
		white-space: nowrap;
	}
	.repeats {
		display: inline-block;
		margin-left: 0.35rem;
		color: var(--muted);
		vertical-align: -0.15em;
	}
	.repeats :global(svg) {
		width: 1rem;
		height: 1rem;
		stroke-width: 2;
	}
	mark {
		border-radius: 3px;
		background: light-dark(#ffe08a, #6b5200);
		color: var(--ink);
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
	.end {
		text-align: right;
	}
</style>
