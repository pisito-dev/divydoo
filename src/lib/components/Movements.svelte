<script lang="ts">
	import { resolve } from '$app/paths';
	import { totalOf } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { deletePayment } from '#lib/data.ts';
	import { dayLabel, monthLabel } from '#lib/dates.ts';
	import { askDeleteExpense } from '#lib/delete-expense.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { highlight } from '#lib/search.ts';
	import { formatMoney } from '#lib/money.ts';
	import { originalOf } from '#lib/rates.ts';
	import { stoppedBy } from '#lib/repeat.js';
	import { stoppedText } from '#lib/repeat-text.ts';
	import CategoryTile from './CategoryTile.svelte';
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
				title: e.title || 'Gasto',
				note: e.note,
				repeats: Boolean(e.repeat),
				stopped: e.repeat ? stoppedBy(e, (id) => !gone.has(id)) : undefined,
				detail: e.paidBy === me?.id ? 'Pagaste tú' : `Pagó ${nameOf(e.paidBy)}`,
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
						? `Pagaste a ${nameOf(p.to)}`
						: p.to === me?.id
							? `${nameOf(p.from)} te pagó`
							: `${nameOf(p.from)} pagó a ${nameOf(p.to)}`,
				detail: 'Pago',
				amount: p.amount,
				share: undefined
			}))
		].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
	);
	const months = $derived.by(() => {
		const byMonth = new Map<string, typeof all>();
		for (const entry of all) {
			const month = entry.date.slice(0, 7);
			byMonth.set(month, [...(byMonth.get(month) ?? []), entry]);
		}
		return [...byMonth];
	});
	const money = (amount: number) => formatMoney(amount, group.currency);

	/** Pregunta lo mismo que el botón de borrar de cada pantalla. */
	async function remove({ kind, id }: (typeof all)[number]) {
		if (kind === 'expenses') {
			const expense = expenses.find((e) => e.id === id);
			if (expense) await askDeleteExpense(expense, expenses);
			return;
		}
		const yes = await confirmAction({
			title: '¿Eliminar este pago?',
			text: 'Se eliminará para todo el grupo y la deuda volverá a aparecer. No se puede deshacer.',
			action: 'Eliminar pago'
		});
		if (yes) await deletePayment(id);
	}
</script>

{#snippet marked(text: string)}{#each highlight(text, words) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}{/snippet}

<!-- La marca va pegada a la última palabra, para que no caiga sola a otra línea. -->
{#snippet repeated(title: string)}
	{const cut = $derived(title.lastIndexOf(' ') + 1)}
	{@render marked(title.slice(0, cut))}<span class={{ together: title.length - cut < 20 }}
		>{@render marked(title.slice(cut))}<span class="repeats" role="img" aria-label="Se repite"><Icon name="repeat" /></span></span
	>
{/snippet}

{#snippet payment(entry: (typeof all)[number])}
	<span class="tile"><Icon name="payment" /></span>
	<span class="grow"><strong>{entry.title}</strong><br /><span class="small muted">{entry.detail} · {dayLabel(entry.date, true)}</span></span>
	<strong class="num">{money(entry.amount)}</strong>
{/snippet}

{#each months as [month, entries] (month)}
	<h2>{monthLabel(month)}</h2>
	<ul class="list">
		{#each entries as entry (entry.id)}
			<li>
				<SwipeRow ondelete={group.archivedAt ? undefined : () => remove(entry)}>
					{#if entry.kind === 'expenses'}
						<a class="row" href="{resolve('/g/[id]/gasto/[expenseId]', { id: group.id, expenseId: entry.id })}{found ? '?buscar' : ''}">
							<CategoryTile category={entry.category} />
							<span class="grow"><strong>{#if entry.repeats}{@render repeated(entry.title)}{:else}{@render marked(entry.title)}{/if}</strong><br /><span class="small muted">{entry.detail} · {dayLabel(entry.date, true)}</span>
								{#if entry.stopped}<span class="stopped small">{stoppedText[entry.stopped]}</span>{/if}
								{#if entry.note}<span class="note small muted">{@render marked(entry.note)}</span>{/if}</span
							>
							<span class="end num">
								<strong>{money(entry.amount)}</strong>
								{#if entry.original}<br /><span class="small muted">{formatMoney(entry.original.amount, entry.original.currency)}</span>{/if}
								{#if entry.share !== undefined}
									<br /><span class="small muted">{entry.share ? `Tu parte ${money(entry.share)}` : 'No participas'}</span>
								{/if}
							</span>
						</a>
					{:else}
						{#if group.archivedAt}
							<div class="row">{@render payment(entry)}</div>
						{:else}
							<a class="row" href="{resolve('/g/[id]/pago', { id: group.id })}?editar={entry.id}">{@render payment(entry)}</a>
						{/if}
					{/if}
				</SwipeRow>
			</li>
		{/each}
	</ul>
{:else}
	<div class="empty">
		{#if !waiting}<div class="mark"><Logo /></div>{/if}
		{#if group.archivedAt}
			<p><strong>No tiene gastos</strong></p>
		{:else}
			<p><strong>Apunta el primer gasto</strong></p>
			<p class="muted">{waiting ? 'No hace falta esperar a que entren.' : 'Di quién ha pagado y Divydoo hace las cuentas.'}</p>
		{/if}
	</div>
{/each}

<style>
	h2 {
		margin: 1.4rem 0 0.5rem;
		color: var(--muted);
	}
	.tile {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 12px;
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
	.end {
		text-align: right;
	}
</style>
