<!-- What each person has put in and what their share is. -->
<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import { present } from '#lib/people/people.ts';
	import type { Spending } from '#lib/expenses/summary.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from '../people/Avatar.svelte';

	interface Props {
		people: Person[];
		/** By person id. */
		spending: Map<string, Spending>;
		me?: Person;
		money: (amount: number) => string;
	}
	let { people, spending, me, money }: Props = $props();
</script>

<ul class="list">
	{#each present(people, (id) => Boolean(spending.get(id)?.paid || spending.get(id)?.share)) as person (person.id)}
		{const { paid, share } = $derived(spending.get(person.id) ?? { paid: 0, share: 0 })}
		{const you = $derived(person.id === me?.id)}
		<li class="row">
			<Avatar {person} {people} />
			<span class="grow cut">{you ? m.person_you({ name: person.name }) : person.name}</span>
			<span class="amounts num">
				<span class="small muted">{you ? m.summary_you_paid() : m.summary_paid()}</span><strong>{money(paid)}</strong>
				<span class="small muted">{you ? m.expense_your_share() : m.summary_share()}</span><span>{money(share)}</span>
			</span>
		</li>
	{/each}
</ul>

<style>
	/* With a long amount, it goes below the name. */
	.row {
		flex-wrap: wrap;
		row-gap: 0;
	}
	/* The amounts fit beside it on almost any phone: a long name gets cut. */
	.grow {
		min-width: 4.4rem;
	}
	.amounts {
		margin-left: auto;
		display: grid;
		grid-template-columns: auto auto;
		align-items: baseline;
		gap: 0 0.6rem;
		text-align: right;
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.amounts {
			margin-left: 0;
			grid-template-columns: auto;
			text-align: left;
		}
	}
</style>
