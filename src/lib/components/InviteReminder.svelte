<!-- Recuerda al admin que aún hay gente sin invitar. Grande si el grupo no tiene gastos. -->
<script lang="ts">
	import type { Group, Person } from '#lib/db.ts';
	import { makeRoom } from '#lib/motion.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Avatar from './Avatar.svelte';

	interface Props {
		group: Group;
		people: Person[];
		/** Quienes faltan por invitar. */
		missing: Person[];
		href: string;
		compact: boolean;
		onclose: () => void;
	}
	let { group, people, missing, href, compact, onclose }: Props = $props();

	// Quiénes son ya se ve en los círculos.
	const text = $derived(missing.length > 1 ? m.reminder_many({ count: missing.length }) : m.reminder_one({ name: missing[0]?.name ?? '' }));
</script>

{#snippet faces()}
	<span class="faces">
		{#each missing.slice(0, compact ? 3 : 6) as person (person.id)}<Avatar {person} {people} small={compact} />{/each}
	</span>
{/snippet}
{#snippet close()}
	<button class="link close" aria-label={m.reminder_close()} onclick={onclose}>×</button>
{/snippet}

<section class={{ compact }} aria-label={m.reminder_label({ group: group.name })} transition:makeRoom>
	{#if compact}
		{@render faces()}
		<span class="who">{text}</span>
		<a class="go" {href}>{m.action_invite()}</a>
	{:else}
		{@render faces()}
		<h2>{m.reminder_title()}</h2>
		<p class="muted">{m.reminder_text()}</p>
		<a class="button primary" {href}>{m.action_invite()}</a>
	{/if}
	{@render close()}
</section>

<style>
	section {
		position: relative;
		display: grid;
		gap: 0.4rem;
		margin-top: 1rem;
		padding: 1.1rem;
		border-radius: 22px;
		background: var(--tint);
	}
	.compact {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin: 1rem 0 0;
		padding: 0.2rem 0.2rem 0.2rem 0.82rem;
		border-radius: var(--radius);
		font-size: 0.95rem;
	}
	h2 {
		margin: 0.3rem 0 0;
		font-size: 1.25rem;
	}
	p {
		margin: 0 0 0.5rem;
	}
	.faces {
		display: flex;
	}
	.faces > :global(* + *) {
		margin-left: -0.45rem;
	}
	.who {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.go {
		padding: 0.6rem 0.2rem;
		text-decoration: none;
	}
	.close {
		min-width: 2.75rem;
		min-height: 2.75rem;
		color: var(--muted);
		font-size: 1.5rem;
		line-height: 1;
	}
	section:not(.compact) .close {
		position: absolute;
		top: 0.3rem;
		right: 0.3rem;
	}
</style>
