<script lang="ts">
	import { icons, uiIcons, type IconName } from '#lib/icons.ts';

	let { name }: { name: IconName | keyof typeof uiIcons } = $props();
	const all: Record<string, string> = { ...icons, ...uiIcons };
</script>

<!-- Si otro móvil tiene una versión más nueva, puede usar un icono que aquí aún no existe. -->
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
