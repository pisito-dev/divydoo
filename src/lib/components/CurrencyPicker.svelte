<!-- La moneda elegida y, al tocarla, la lista de todas con un buscador. -->
<script lang="ts">
	import { allCurrencies, commonCurrencies, currencyOf, findCurrencies, type Currency } from '#lib/currencies.ts';
	import Icon from './Icon.svelte';
	import SearchBox from './SearchBox.svelte';

	let { value = $bindable() }: { value: string } = $props();

	let open = $state(false);
	let query = $state('');
	const current = $derived(currencyOf(value));
	const found = $derived(query.trim() ? findCurrencies(query) : undefined);

	function choose(code: string) {
		value = code;
		open = false;
	}
</script>

{#snippet option(currency: Currency, country?: string)}
	<li>
		<button type="button" class="row" aria-current={currency.code === value ? 'true' : undefined} onclick={() => choose(currency.code)}>
			<span class={['tile', { long: currency.symbol.length > 2 }]} aria-hidden="true">{currency.symbol}</span>
			<span class="grow">{currency.name}<span class="sub">{currency.code}{country ? ` · ${country}` : ''}</span></span>
			{#if currency.code === value}<span class="chosen"><Icon name="check" /></span>{/if}
		</button>
	</li>
{/snippet}

<div class="field">
	<span class="caption" id="currency-caption">Moneda</span>
	<button
		type="button"
		class="current"
		aria-haspopup="dialog"
		aria-describedby="currency-caption"
		onclick={() => {
			query = '';
			open = true;
		}}
	>
		<span class={['tile', { long: current.symbol.length > 2 }]} aria-hidden="true">{current.symbol}</span>
		<span class="grow">{current.name}<span class="sub">{current.code}</span></span>
		<span class="change">Cambiar</span>
	</button>
</div>

{#if open}
	<dialog aria-labelledby="currency-title" {@attach (dialog) => dialog.showModal()} onclose={() => (open = false)}>
		<div class="top">
			<!-- El foco va al título: en el buscador, el teclado taparía la lista. -->
			<!-- svelte-ignore a11y_autofocus -->
			<h2 id="currency-title" tabindex="-1" autofocus>Moneda</h2>
			<button type="button" class="link" aria-label="Cerrar" onclick={() => (open = false)}><span aria-hidden="true">×</span></button>
		</div>
		<form
			role="search"
			onsubmit={(event) => {
				event.preventDefault();
				if (found?.length === 1) choose(found[0].currency.code);
			}}
		>
			<SearchBox bind:value={query} label="Moneda o país" />
		</form>
		<div class="options">
			{#if found}
				{#if found.length}
					<ul class="list">
						{#each found as { currency, country } (currency.code)}{@render option(currency, country)}{/each}
					</ul>
				{:else}
					<p class="muted none" role="status">No encuentro esa moneda. Prueba con el país.</p>
				{/if}
			{:else}
				<h3>Más usadas</h3>
				<ul class="list">
					{#each commonCurrencies as currency (currency.code)}{@render option(currency)}{/each}
				</ul>
				<h3>Todas</h3>
				<ul class="list">
					{#each allCurrencies() as currency (currency.code)}{@render option(currency)}{/each}
				</ul>
			{/if}
		</div>
	</dialog>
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
	.change,
	.chosen {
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
	/* Alto fijo: si no, al buscar cambiaría de tamaño con cada letra. */
	dialog {
		width: min(28rem, 100vw - 1.5rem);
		height: min(44rem, 100dvh - 3rem - env(safe-area-inset-top));
		max-height: none;
		padding: 1rem 0 0;
		overflow: hidden;
		border: 1px solid var(--edge);
		border-radius: 22px;
		background: var(--bg);
		color: var(--ink);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	dialog::backdrop {
		background: #140e2b99;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-inline: 1rem;
	}
	h2 {
		margin: 0;
		font-size: 1.35rem;
		outline: none;
	}
	.top button {
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: -0.5rem -0.6rem -0.5rem 0;
		font-size: 1.6rem;
		line-height: 1;
	}
	form {
		display: block;
		margin: 0;
		padding: 0.8rem 1rem;
	}
	.options {
		flex: 1;
		overflow: auto;
		overscroll-behavior: contain;
		padding: 0.2rem 1rem 1.2rem;
	}
	h3 {
		margin: 1rem 0 0.5rem;
		font-size: 1rem;
		color: var(--muted);
	}
	h3:first-child {
		margin-top: 0;
	}
	.none {
		padding: 1.5rem 0;
		text-align: center;
	}
</style>
