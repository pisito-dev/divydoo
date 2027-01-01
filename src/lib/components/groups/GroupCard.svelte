<!-- A group on the home screen: how you're doing in it and who's there. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { computeBalances, spentIn } from '#lib/money/balances.ts';
	import { isMe } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { present } from '#lib/people/people.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from '../people/Avatar.svelte';
	import CategoryTile from '../categories/CategoryTile.svelte';

	const MAX_FACES = 6;

	interface Props {
		group: Group;
		people: Person[];
		expenses: Expense[];
		payments: Payment[];
		/** The email of whoever is looking. */
		email?: string;
	}
	let { group, people, expenses, payments, email }: Props = $props();

	const me = $derived(people.find((p) => isMe(p, email)));
	const balance = $derived(me ? (computeBalances(people.map((p) => p.id), expenses, payments).get(me.id) ?? 0) : 0);
	const status = $derived.by(() => {
		const money = (n: number) => formatMoney(n, group.currency);
		if (balance > 0) return m.account_owed({ amount: money(balance) });
		if (balance < 0) return m.account_owes({ amount: money(-balance) });
		const spent = spentIn(expenses);
		if (!spent) return m.home_no_expenses();
		return me ? m.home_settled() : m.home_spent({ amount: money(spent) });
	});
	const inside = $derived(present(people));
</script>

<a class="card" href={resolve('/groups/[id]/[[tab=tab]]', { id: group.id })}>
	<span class="mark-tile"><CategoryTile category={groupLook(group)} /></span>
	<strong class="name">{group.name}</strong>
	<span class={['num', { plus: balance > 0, minus: balance < 0, muted: balance === 0 }]}>{status}</span>
	<span class="faces">
		{#each inside.slice(0, MAX_FACES) as person (person.id)}<Avatar {person} {people} small />{/each}
		{#if inside.length > MAX_FACES}<span class="small muted">{m.home_more_people({ count: inside.length - MAX_FACES })}</span>{/if}
	</span>
</a>

<style>
	.card {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0 0.8rem;
		margin-bottom: 0.75rem;
		padding: 1rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 18px;
		color: inherit;
		text-decoration: none;
	}
	.card > * {
		grid-column: 2;
	}
	.card > .mark-tile {
		grid-area: 1 / 1 / 3 / 2;
	}
	.name {
		font-size: 1.2rem;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	.card .num {
		white-space: normal;
		font-weight: 650;
	}
	.faces {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		margin-top: 0.5rem;
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.faces {
			flex-wrap: wrap;
		}
		.card > *,
		.card > .mark-tile {
			grid-area: auto / 1 / auto / 3;
		}
		.card > .mark-tile {
			display: none;
		}
	}
</style>
