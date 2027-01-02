<!-- How much the expense is and in which currency. If it isn't the group's, how much it is in that one shows below. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import type { Conversion } from '#lib/money/conversion.svelte.ts';
	import { currencyOf } from '#lib/money/currencies.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { parseMoney, toInput } from '#lib/money/money.ts';
	import { m } from '#lib/paraglide/messages.js';
	import ConvertedAmount from './ConvertedAmount.svelte';
	import CurrencyDialog from './CurrencyDialog.svelte';
	import Keypad, { amountKeyboard } from './Keypad.svelte';
	import FieldError from '../ui/FieldError.svelte';
	import Icon from '../ui/Icon.svelte';

	interface Props {
		/** What's been typed. */
		text: string;
		currency: string;
		/** The group's. */
		home: string;
		/** A repeating one is always in the group's. */
		fixed: boolean;
		/** The ones that come first when choosing. */
		mine: string[];
		conversion: Conversion;
		/** To start typing right after opening. */
		focused: boolean;
		error: string;
		totalError: string;
	}
	let { text = $bindable(), currency = $bindable(), home, fixed, mine, conversion, focused, error, totalError }: Props = $props();

	let choosing = $state(false);
	let input: HTMLInputElement | undefined;
	onMount(() => {
		if (focused) input?.focus();
	});

	const amount = $derived(parseMoney(text, currency));

	function write(value: string) {
		text = value;
		if (conversion.known) conversion.clear();
	}
	function choose(code: string) {
		choosing = false;
		if (!amount) void focusField('amount');
		if (code === currency) return;
		currency = code;
		conversion.clear();
	}
</script>

<div class="field">
	<label for="amount">{fixed ? m.amount_label_in({ currency: home }) : m.amount_label()}</label>
	<div class={{ with: !fixed }}>
		<input
			id="amount"
			class="amount num"
			bind:this={input}
			inputmode={amountKeyboard}
			autocomplete="off"
			placeholder={toInput(0, currency)}
			aria-invalid={Boolean(error)}
			aria-describedby="amount-error"
			bind:value={() => text, write}
		/>
		{#if !fixed}
			<button
				type="button"
				class="currency"
				aria-haspopup="dialog"
				aria-label={m.expense_currency({ currency: `${currency}, ${currencyOf(currency).name}` })}
				onclick={() => (choosing = true)}
			>
				{currency}<Icon name="chevron-right" />
			</button>
		{/if}
	</div>
	<FieldError id="amount-error" text={error} />
	<Keypad for="amount" {text} {currency} />
	{#if conversion.foreign && amount}<ConvertedAmount {conversion} {currency} {home} error={totalError} />{/if}
</div>
{#if choosing}
	<CurrencyDialog value={currency} {mine} onchoose={choose} onclose={() => (choosing = false)} />
{/if}

<style>
	.with {
		position: relative;
	}
	.with .amount {
		padding-right: 6.2rem;
	}
	.currency {
		position: absolute;
		top: 50%;
		right: 0.5rem;
		translate: 0 -50%;
		gap: 0.15rem;
		min-height: 2.75rem;
		padding: 0.3rem 0.5rem 0.3rem 0.8rem;
		border: 0;
		border-radius: 11px;
		background: var(--tint);
	}
	.currency :global(svg) {
		width: 1rem;
		height: 1rem;
		stroke-width: 2.5;
		rotate: 90deg;
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.with .amount {
			padding-right: 0.9rem;
		}
		.currency {
			position: static;
			translate: none;
			margin-top: 0.5rem;
		}
	}
</style>
