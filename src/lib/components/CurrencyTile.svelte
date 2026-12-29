<!-- El símbolo de una moneda, del tamaño de los iconos. Solo de adorno: al lado va su nombre. -->
<script lang="ts">
	let { symbol }: { symbol: string } = $props();
</script>

<span class={['tile', { long: symbol.length > 2 }]} aria-hidden="true">{symbol}</span>

<style>
	.tile {
		background: var(--tint);
		color: var(--ink);
		font-weight: 700;
	}
	.long {
		font-size: 0.8rem;
	}
</style>
