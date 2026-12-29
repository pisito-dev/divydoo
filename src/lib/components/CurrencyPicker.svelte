<!-- La moneda elegida; al tocarla, se cambia. -->
<script lang="ts">
	import { currencyOf } from '#lib/currencies.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CurrencyDialog from './CurrencyDialog.svelte';
	import CurrencyTile from './CurrencyTile.svelte';
	import Icon from './Icon.svelte';

	let { value = $bindable() }: { value: string } = $props();

	let open = $state(false);
	const current = $derived(currencyOf(value));
</script>

<div class="field">
	<span class="caption" id="currency-caption">{m.currency()}</span>
	<button
		type="button"
		class="current"
		aria-haspopup="dialog"
		aria-describedby="currency-caption"
		onclick={() => (open = true)}
	>
		<CurrencyTile symbol={current.symbol} />
		<span class="grow">{current.name}<span class="sub">{current.code}</span></span>
		<span class="muted"><Icon name="chevron-right" /></span>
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
	.current {
		justify-content: flex-start;
		gap: 0.75rem;
		width: 100%;
		padding: 0.7rem 0.82rem;
		font-weight: 400;
		line-height: 1.25;
		text-align: left;
	}
</style>
