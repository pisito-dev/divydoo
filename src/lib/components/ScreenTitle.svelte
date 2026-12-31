<!-- Lo de arriba de casi todas las pantallas: la flecha de volver, el título y la barra fija que los recuerda al bajar. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Group } from '#lib/db.ts';
	import { groupLook } from '#lib/look.ts';
	import BackLink from './BackLink.svelte';
	import StickyBar from './StickyBar.svelte';

	// Con `group` vuelve a ese grupo; con `label`, a donde diga.
	let { title, href, group, label, action }: { title: string; href: string; group?: Group; label?: string; /** El botón del final, también en la barra. */ action?: Snippet } = $props();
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
	/* A la altura del título, sin agrandar la fila. */
	div > :global(button) {
		flex: none;
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: -0.4rem -0.4rem -0.4rem 0;
	}
</style>
