<!-- The top of almost every screen: the back arrow, the title and the sticky bar that keeps them in sight when scrolling. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Group } from '#lib/db.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import BackLink from './BackLink.svelte';
	import StickyBar from './StickyBar.svelte';

	// With `group` it goes back to that group; with `label`, wherever it says.
	let { title, href, group, label, action }: { title: string; href: string; group?: Group; label?: string; /** The button at the end, also in the bar. */ action?: Snippet } = $props();
</script>

<BackLink {href} {group} {label} />
{#if action}
	<div><h1>{title}</h1>{@render action()}</div>
{:else}
	<h1>{title}</h1>
{/if}
<StickyBar {title} groupName={group?.name} look={group && groupLook(group)} {href} place={label ?? group?.name} {action} />

<style>
	div {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 0.3rem;
	}
	/* Level with the title, without making the row taller. */
	div > :global(button) {
		flex: none;
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: -0.4rem -0.4rem -0.4rem 0;
	}
</style>
