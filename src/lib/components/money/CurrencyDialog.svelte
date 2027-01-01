<!-- The list of every currency, with a search field. -->
<script lang="ts">
	import { allCurrencies, commonCurrencies, currencyOf, findCurrencies, type Currency } from '#lib/money/currencies.ts';
	import { modal } from '#lib/ui/modal.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CurrencyTile from './CurrencyTile.svelte';
	import DialogTitle from '../ui/DialogTitle.svelte';
	import Icon from '../ui/Icon.svelte';
	import SearchBox from '../ui/SearchBox.svelte';

	interface Props {
		value: string;
		/** The ones at the very top, before the most used. */
		mine?: string[];
		onchoose: (code: string) => void;
		onclose: () => void;
	}
	let { value, mine = [], onchoose, onclose }: Props = $props();

	let query = $state('');
	const first = $derived([...new Set([...mine, ...commonCurrencies])].map(currencyOf));
	const found = $derived(query.trim() ? findCurrencies(query) : undefined);
</script>

{#snippet option(currency: Currency, country?: string)}
	<li>
		<button type="button" class="row" aria-current={currency.code === value ? 'true' : undefined} onclick={() => onchoose(currency.code)}>
			<CurrencyTile symbol={currency.symbol} />
			<span class="grow">{currency.name}<span class="sub">{currency.code}{country ? ` · ${country}` : ''}</span></span>
			{#if currency.code === value}<span class="chosen"><Icon name="check" /></span>{/if}
		</button>
	</li>
{/snippet}

<dialog class="sheet" aria-labelledby="currency-title" {@attach modal} {onclose}>
	<div class="top"><DialogTitle id="currency-title" text={m.currency()} list {onclose} /></div>
	<form
		role="search"
		onsubmit={(event) => {
			event.preventDefault();
			if (found?.length === 1) onchoose(found[0].currency.code);
		}}
	>
		<SearchBox bind:value={query} label={m.currency_search()} />
	</form>
	<div class="choices">
		{#if found}
			{#if found.length}
				<ul class="list">
					{#each found as { currency, country } (currency.code)}{@render option(currency, country)}{/each}
				</ul>
			{:else}
				<p class="muted none" role="status">{m.currency_none()}</p>
			{/if}
		{:else}
			<h3>{m.currency_common()}</h3>
			<ul class="list">
				{#each first as currency (currency.code)}{@render option(currency)}{/each}
			</ul>
			<h3>{m.currency_all()}</h3>
			<ul class="list">
				{#each allCurrencies() as currency (currency.code)}{@render option(currency)}{/each}
			</ul>
		{/if}
	</div>
</dialog>

<style>
	.chosen {
		flex: none;
		color: var(--brand);
	}
	/* Fixed height: otherwise the size would change with every letter typed. */
	dialog {
		width: min(28rem, 100vw - 1.5rem);
		height: min(44rem, 100dvh - 3rem - env(safe-area-inset-top));
		max-height: none;
		padding: 1rem 0 0;
		overflow: hidden;
		background: var(--bg);
	}
	dialog[open] {
		display: flex;
		flex-direction: column;
	}
	@media (max-width: 34rem) {
		dialog {
			height: calc(100dvh - 4.5rem - env(safe-area-inset-top));
		}
	}
	.top {
		padding-inline: 1rem;
	}
	form {
		display: block;
		margin: 0;
		padding: 0.8rem 1rem;
	}
	.choices {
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
