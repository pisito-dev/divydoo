<!-- Arriba en las pantallas de dentro de un grupo: dice en cuál estás y te devuelve a él. -->
<script lang="ts">
	import { colorStyle } from '#lib/colors.ts';
	import type { Group } from '#lib/db.ts';
	import { groupLook } from '#lib/look.ts';
	import Icon from './Icon.svelte';

	let { href, group }: { href: string; group?: Group } = $props();
	const look = $derived(groupLook(group ?? { name: '' }));
</script>

<a {href} aria-label={group ? `Volver a ${group.name}` : 'Volver al grupo'}>
	<Icon name="chevron-left" />
	{#if group}
		<span class="mini" style={colorStyle(look.color)}><Icon name={look.icon} /></span>
		<span class="name">{group.name}</span>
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
		text-decoration: none;
	}
	a > :global(svg) {
		flex: none;
	}
	.mini {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.9rem;
		height: 1.9rem;
		border-radius: 9px;
		background: var(--cat-bg);
		color: var(--cat-ink);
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
