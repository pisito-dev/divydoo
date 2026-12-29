<!-- Las dos mitades del logo, con su mismo giro, asomando por la esquina de una tarjeta de color. -->
<script lang="ts">
	let { top, right }: { top: string; right: string } = $props();
</script>

<svg viewBox="8 6 184 188" aria-hidden="true" style:top style:right>
	<g transform="rotate(12 100 100)">
		<path d="M96 13a78 78 0 0 0 0 156z" fill="#fff" opacity="0.16" />
		<path d="M104 31a78 78 0 0 1 0 156z" fill="var(--mint)" />
	</g>
</svg>

<style>
	svg {
		position: absolute;
		z-index: -1;
		width: 10.5rem;
	}
</style>
