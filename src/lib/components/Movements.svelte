<script lang="ts">
	import { resolve } from '$app/paths';
	import { totalOf } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import { dayLabel, monthLabel } from '#lib/dates.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';
	import CategoryTile from './CategoryTile.svelte';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		payments: Payment[];
		me?: Person;
		catalog: Catalog;
		nameOf: (id: string) => string;
	}
	let { group, expenses, payments, me, catalog, nameOf }: Props = $props();

	const all = $derived(
		[
			...expenses.map((e) => ({
				kind: 'expenses' as const,
				id: e.id,
				date: e.date,
				createdAt: e.createdAt,
				category: catalog.of(e),
				title: e.title || 'Gasto',
				note: e.note,
				detail: e.paidBy === me?.id ? 'Pagaste tú' : `Pagó ${nameOf(e.paidBy)}`,
				amount: totalOf(e.splits),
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
</script>

{#each months as [month, entries] (month)}
	<h2>{monthLabel(month)}</h2>
	<ul class="list">
		{#each entries as entry (entry.id)}
			<li>
				{#if entry.kind === 'expenses'}
					<a class="row" href={resolve('/g/[id]/gasto/[expenseId]', { id: group.id, expenseId: entry.id })}>
						<CategoryTile category={entry.category} />
						<span class="grow"><strong>{entry.title}</strong><br /><span class="small muted">{entry.detail} · {dayLabel(entry.date)}</span>
							{#if entry.note}<span class="note small muted">{entry.note}</span>{/if}</span
						>
						<span class="end num">
							<strong>{money(entry.amount)}</strong>
							{#if entry.share !== undefined}
								<br /><span class="small muted">{entry.share ? `Tu parte ${money(entry.share)}` : 'No participas'}</span>
							{/if}
						</span>
					</a>
				{:else}
					<a class="row" href="{resolve('/g/[id]/pago', { id: group.id })}?editar={entry.id}">
						<span class="tile"><Icon name="payment" /></span>
						<span class="grow"><strong>{entry.title}</strong><br /><span class="small muted">{entry.detail} · {dayLabel(entry.date)}</span></span>
						<strong class="num">{money(entry.amount)}</strong>
					</a>
				{/if}
			</li>
		{/each}
	</ul>
{:else}
	<div class="empty">
		<div class="mark"><Logo /></div>
		<p><strong>Apunta el primer gasto</strong></p>
		<p class="muted">Di quién ha pagado y Divydoo hace las cuentas.</p>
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
		background: light-dark(#c9f5e2, #14593f); /* la menta del logo */
		color: light-dark(#08674a, #9df2d0);
	}
	.note {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		font-style: italic;
	}
	.end {
		text-align: right;
	}
</style>
