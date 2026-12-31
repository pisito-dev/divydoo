<!-- Lo de arriba de casi todas las pantallas: la flecha de volver, el título y la barra fija que los recuerda al bajar. -->
<script lang="ts">
	import type { Group } from '#lib/db.ts';
	import { groupLook } from '#lib/look.ts';
	import BackLink from './BackLink.svelte';
	import StickyBar from './StickyBar.svelte';

	// Con `group` vuelve a ese grupo; con `label`, a donde diga.
	let { title, href, group, label }: { title: string; href: string; group?: Group; label?: string } = $props();
</script>

<BackLink {href} {group} {label} />
<h1>{title}</h1>
<StickyBar {title} groupName={group?.name} look={group && groupLook(group)} {href} place={label ?? group?.name} />
