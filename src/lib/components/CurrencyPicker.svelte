<!-- La moneda elegida; al tocarla, se cambia. -->
<script lang="ts">
	import { currencyOf } from '#lib/currencies.ts';
	import CurrencyDialog from './CurrencyDialog.svelte';

	let { value = $bindable() }: { value: string } = $props();

	let open = $state(false);
	const current = $derived(currencyOf(value));
</script>

<div class="field">
	<span class="caption" id="currency-caption">Moneda</span>
	<button
		type="button"
		class="current"
		aria-haspopup="dialog"
		aria-describedby="currency-caption"
		onclick={() => (open = true)}
	>
		<span class={['tile', { long: current.symbol.length > 2 }]} aria-hidden="true">{current.symbol}</span>
		<span class="grow">{current.name}<span class="sub">{current.code}</span></span>
		<span class="change">Cambiar</span>
	</button>
</div>

{#if open}
	<CurrencyDialog
		{value}
		onchoose={(code) => {
			value = code;
			open = false;
		}}
		onclose={() => (open = false)}
	/>
{/if}

<style>
	.caption {
		font-weight: 650;
	}
	.current {
		justify-content: flex-start;
		gap: 0.75rem;
		width: 100%;
		padding: 0.5rem 0.9rem 0.5rem 0.6rem;
		font-weight: 400;
		line-height: 1.25;
		text-align: left;
	}
	.change {
		flex: none;
		color: var(--brand);
		font-weight: 650;
	}
	.tile {
		background: var(--tint);
		color: var(--ink);
		font-weight: 700;
	}
	.tile.long {
		font-size: 0.8rem;
	}
</style>
