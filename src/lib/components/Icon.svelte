<script lang="ts">
	import { icons, uiIcons, type AnyIcon } from '#lib/ui/icons.ts';

	let { name }: { name: AnyIcon } = $props();
	const all: Record<string, string> = { ...icons, ...uiIcons };
</script>

<!-- Another phone with a newer version may use an icon that doesn't exist here yet. -->
<svg viewBox="0 0 24 24" aria-hidden="true">{@html all[name] ?? icons.other}</svg>

<style>
	svg {
		display: block;
		width: 1.45rem;
		height: 1.45rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
