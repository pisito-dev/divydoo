<script lang="ts">
	import { resolve } from '$app/paths';
	import { totalOf } from '#lib/balances.ts';
	import { categoryOf, learn } from '#lib/category.ts';
	import { setDeleted } from '#lib/data.ts';
	import { dayLabel } from '#lib/dates.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		payments: Payment[];
		me?: Person;
		nameOf: (id: string) => string;
	}
	let { group, expenses, payments, me, nameOf }: Props = $props();

	const learned = $derived(learn(expenses));
	const all = $derived(
		[
			...expenses.map((e) => ({
				kind: 'expenses' as const,
				id: e.id,
				date: e.date,
				createdAt: e.createdAt,
				deleted: Boolean(e.deletedAt),
				icon: categoryOf(e, learned),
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
				deleted: Boolean(p.deletedAt),
				icon: 'payment' as const,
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
	const days = $derived.by(() => {
		const byDate = new Map<string, typeof all>();
		for (const entry of all) {
			if (!entry.deleted) byDate.set(entry.date, [...(byDate.get(entry.date) ?? []), entry]);
		}
		return [...byDate];
	});
	const deleted = $derived(all.filter((e) => e.deleted));
	const money = (amount: number) => formatMoney(amount, group.currency);
</script>

{#each days as [date, entries] (date)}
	<h2>{dayLabel(date)}</h2>
	<ul class="list">
		{#each entries as entry (entry.id)}
			<li>
				{#if entry.kind === 'expenses'}
					<a class="row" href={resolve('/g/[id]/gasto/[expenseId]', { id: group.id, expenseId: entry.id })}>
						<span class="tile"><Icon name={entry.icon} /></span>
						<span class="grow"><strong>{entry.title}</strong><br /><span class="small muted">{entry.detail}</span>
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
						<span class="tile paid"><Icon name={entry.icon} /></span>
						<span class="grow"><strong>{entry.title}</strong><br /><span class="small muted">{entry.detail}</span></span>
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

{#if deleted.length}
	<details>
		<summary>Borrados ({deleted.length})</summary>
		<ul class="list">
			{#each deleted as entry (entry.id)}
				<li class="row">
					<span class="grow">{entry.title}</span>
					<span class="num">{money(entry.amount)}</span>
					<button class="link" onclick={() => setDeleted(entry.kind, entry.id, false)}>Recuperar</button>
				</li>
			{/each}
		</ul>
	</details>
{/if}

<style>
	h2 {
		margin: 1.4rem 0 0.5rem;
		color: var(--muted);
	}
	h2::first-letter {
		text-transform: uppercase;
	}
	.tile {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 12px;
		background: var(--tint);
		color: var(--brand);
	}
	.tile.paid {
		color: var(--plus);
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
	details {
		margin-top: 1.2rem;
	}
</style>
