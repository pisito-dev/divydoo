<!-- At the top of each screen: the back arrow, with the name of where it leads. -->
<script lang="ts">
	import { colorStyle } from '#lib/ui/colors.ts';
	import type { Group } from '#lib/db.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from './Icon.svelte';

	// With `group` it goes back to that group; with `label`, wherever it says. With both it shows the group, but goes back to something of its own, like a year.
	let { href, group, label }: { href: string; group?: Group; label?: string } = $props();
	const look = $derived(groupLook(group ?? { name: '' }));
</script>

<a {href} style={!group && label ? '--cat-ink: var(--brand)' : colorStyle(look.color)} aria-label={(label ?? group?.name) ? m.back_to({ place: label ?? group?.name ?? '' }) : m.back_to_group()}>
	<Icon name="chevron-left" />
	{#if group}
		<span class="mini"><Icon name={look.icon} /></span>
		<span class="name">{group.name}</span>
	{:else if label}
		<span>{label}</span>
	{/if}
</a>

<style>
	a {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		width: fit-content;
		max-width: 100%;
		min-height: 2.75rem;
		margin: -0.5rem 0 0 -0.4rem;
		color: var(--cat-ink);
		text-decoration: none;
	}
	a > :global(svg) {
		flex: none;
		color: var(--brand); /* the arrow is always the same, whatever the group's color */
	}
	.mini {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 9px;
		background: var(--cat-bg);
	}
	.mini :global(svg) {
		width: 1.1rem;
		height: 1.1rem;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
