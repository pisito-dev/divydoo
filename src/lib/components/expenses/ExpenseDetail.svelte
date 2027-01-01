<!-- An expense that can only be looked at: one in an archived group. -->
<script lang="ts">
	import { totalOf } from '#lib/money/balances.ts';
	import type { Category } from '#lib/expenses/category.ts';
	import { dayLabel } from '#lib/common/dates.ts';
	import type { Expense, Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { nameForYou, nameIn } from '#lib/people/people.ts';
	import { originalOf, rateText } from '#lib/money/rates.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from '../people/Avatar.svelte';
	import CategoryTile from '../categories/CategoryTile.svelte';

	let { expense, people, me, category }: { expense: Expense; people: Person[]; me?: Person; category: Category } = $props();
	const money = (amount: number) => formatMoney(amount, expense.currency);
	const original = $derived(originalOf(expense, totalOf(expense.splits)));
	const payer = $derived(expense.paidBy === me?.id ? m.paid_by_you() : m.paid_by({ name: nameIn(people, expense.paidBy) }));
</script>

<p class="total num" style:--length={money(totalOf(expense.splits)).length}>{money(totalOf(expense.splits))}</p>
{#if original}<p class="muted num">{formatMoney(original.amount, original.currency)} · {rateText(original.rate, original.currency, expense.currency)}</p>{/if}
<ul class="list">
	<li class="row">
		<CategoryTile {category} />
		<span class="grow">{payer}<span class="sub">{category.name} · {dayLabel(expense.date)}</span></span>
	</li>
</ul>
{#if expense.note}<p class="note">{expense.note}</p>{/if}

<h2>{m.split_detail()}</h2>
<ul class="list">
	{#each people.filter((p) => expense.splits[p.id]) as person (person.id)}
		<li class="row">
			<Avatar {person} {people} />
			<span class="grow">{nameForYou(person, me?.id)}</span>
			<strong class="num">{money(expense.splits[person.id])}</strong>
		</li>
	{/each}
</ul>

<style>
	.total {
		margin: 0.8rem 0;
	}
	.note {
		margin-top: 1rem;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
</style>
