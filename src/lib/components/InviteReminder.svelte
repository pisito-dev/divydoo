<!-- Recuerda al admin que aún hay gente sin invitar. Grande si el grupo no tiene gastos. -->
<script lang="ts">
	import type { Group, Person } from '#lib/db.ts';
	import { linksEnabled } from '#lib/invite-link.svelte.ts';
	import Avatar from './Avatar.svelte';
	import ShareLink from './ShareLink.svelte';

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
	const text = $derived(missing.length > 1 ? `${missing.length} sin invitar` : `${missing[0]?.name}, sin invitar`);
</script>

{#snippet faces()}
	<span class="faces">
		{#each missing.slice(0, compact ? 3 : 6) as person (person.id)}<Avatar {person} {people} small={compact} />{/each}
	</span>
{/snippet}
{#snippet close()}
	<button class="link close" aria-label="No recordármelo más" onclick={onclose}>×</button>
{/snippet}

<section class={{ compact }} aria-label="Invitar a {group.name}">
	{#if compact}
		{@render faces()}
		<span class="who">{text}</span>
		<a class="go" {href}>Invitar</a>
	{:else}
		{@render faces()}
		<h2>Invita a tu gente</h2>
		<p class="muted">Para que vean los gastos y apunten los suyos.</p>
		{#if linksEnabled}
			<ShareLink {group} class="primary">Compartir enlace</ShareLink>
			<a class="email" {href}>Invitar por email</a>
		{:else}
			<a class="button primary" {href}>Invitar por email</a>
		{/if}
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
	.email {
		display: grid;
		place-items: center;
		min-height: 2.6rem;
		margin-bottom: -0.5rem;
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
