<!-- How the app works, in three steps, with pieces of the sample group. -->
<script lang="ts">
	import { createCatalog } from '#lib/expenses/category.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Movements from '../expenses/Movements.svelte';
	import Avatar from '../people/Avatar.svelte';
	import Rich from '../ui/Rich.svelte';
	import { demoGroup } from './demo.ts';

	const { group, me, other, petrol, owed, nameOf } = $derived(demoGroup());
	const people = $derived([me, other]);
</script>

{#snippet faces()}
	<div class="faces">
		{#each people as person (person.id)}<Avatar {person} {people} />{/each}
		<span class="more">+</span>
	</div>
{/snippet}
{#snippet expense()}
	<Movements {group} expenses={[petrol]} payments={[]} {me} {nameOf} catalog={createCatalog()} />
{/snippet}
{#snippet payment()}
	<ul class="list">
		<li class="row">
			<Avatar person={other} {people} />
			<span class="grow"><Rich text={m.balances_pays_you({ from: other.name })} /></span>
			<strong class="num">{formatMoney(owed, group.currency)}</strong>
		</li>
	</ul>
{/snippet}

<h2>{m.welcome_steps()}</h2>
<ol>
	{#each [[m.welcome_step_group(), m.welcome_step_group_text(), faces], [m.welcome_step_expenses(), m.welcome_step_expenses_text(), expense], [m.welcome_step_settle(), m.welcome_step_settle_text(), payment]] as const as [title, text, piece], i (i)}
		<li>
			<h3>{title}</h3>
			<p class="muted">{text}</p>
			<!-- Only to look at, like the one on the cover. -->
			<div class="piece" inert aria-hidden="true">{@render piece()}</div>
		</li>
	{/each}
</ol>

<style>
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
		counter-reset: step;
	}
	ol > li {
		position: relative;
		padding: 0 0 1.8rem 3.4rem;
		counter-increment: step;
	}
	ol > li::before {
		content: counter(step);
		position: absolute;
		left: 0;
		top: -0.3rem;
		display: grid;
		place-items: center;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		background: var(--brand);
		color: var(--on-brand);
		font-weight: 800;
	}
	/* The line that joins each number with the next one. */
	ol > li:not(:last-child)::after {
		content: '';
		position: absolute;
		left: 1.1rem;
		top: 2.5rem;
		bottom: 0.7rem;
		width: 0.2rem;
		border-radius: 1rem;
		background: var(--tint);
	}
	h3 {
		margin: 0;
		font-size: 1.25rem;
		line-height: 1.3;
	}
	p {
		margin: 0.15rem 0 0.8rem;
	}
	/* Slightly smaller, so that the rows fit next to the numbers. */
	.piece {
		zoom: 0.88;
	}
	.piece :global(h2) {
		display: none;
	}
	.faces {
		display: flex;
		gap: 0.4rem;
	}
	.more {
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 50%;
		background: var(--tint);
		color: var(--brand);
		font-weight: 750;
	}
</style>
