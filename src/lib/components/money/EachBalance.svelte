<!-- Each person's balance, with a bar to one side or the other depending on whether they owe or are owed. -->
<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { present } from '#lib/people/people.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from '../people/Avatar.svelte';

	let { people, balances, me, currency }: { people: Person[]; balances: Map<string, number>; me?: Person; currency: string } = $props();

	const max = $derived(Math.max(1, ...[...balances.values()].map(Math.abs)));
</script>

<ul class="list">
	{#each present(people, (id) => Boolean(balances.get(id))) as person (person.id)}
		{const value = $derived(balances.get(person.id) ?? 0)}
		<li class="line">
			<Avatar {person} {people} />
			<span class="grow cut">{person.id === me?.id ? m.person_you({ name: person.name }) : person.name}</span>
			<strong class={['num', { plus: value > 0, minus: value < 0 }]}>
				{value > 0 ? '+' : ''}{formatMoney(value, currency)}
			</strong>
			{#if value}
				<span class="axis" aria-hidden="true">
					<span class={['bar', { owes: value < 0 }]} style:width="{(Math.abs(value) / max) * 50}%"></span>
				</span>
			{/if}
		</li>
	{/each}
</ul>

<style>
	.line {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.1rem 0.75rem;
		padding: 0.7rem 0.82rem;
	}
	.axis {
		grid-column: 2 / -1;
		position: relative;
		height: 0.55rem;
		background: linear-gradient(var(--line), var(--line)) center / 2px 100% no-repeat;
	}
	.bar {
		position: absolute;
		inset: 0 auto 0 50%;
		background: var(--plus);
		border-radius: 0 99px 99px 0;
		transition: width 0.3s;
	}
	.bar.owes {
		inset: 0 50% 0 auto;
		background: var(--minus);
		border-radius: 99px 0 0 99px;
	}
	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
