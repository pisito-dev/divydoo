<!--
	How much the expense is in the group's currency. It's worked out on its own and shown as text: the field appears
	when it needs correcting, for instance with what the bank charged, or when there's no rate for that currency.
-->
<script lang="ts">
	import type { Conversion } from '#lib/money/conversion.svelte.ts';
	import { focusField } from '#lib/ui/focus.ts';
	import { formatMoney, toInput } from '#lib/money/money.ts';
	import { rateText } from '#lib/money/rates.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Keypad, { amountKeyboard } from './Keypad.svelte';
	import FieldError from '../ui/FieldError.svelte';

	interface Props {
		conversion: Conversion;
		/** The expense's. */
		currency: string;
		/** The group's. */
		home: string;
		error: string;
	}
	let { conversion, currency, home, error }: Props = $props();
	const { rate, rateDay, total, automatic } = $derived(conversion);

	function correct() {
		conversion.write(total ? toInput(total, home) : '');
		void focusField('total');
	}
	function undo() {
		conversion.useAutomatic();
		void focusField('correct');
	}
</script>

<!-- Also when it's so little that it comes to zero: otherwise saving would do nothing without saying why. -->
{#if conversion.typing || error}
	<div class="field">
		<label for="total">{m.rate_in({ currency: home })}</label>
		<input
			id="total"
			class="num"
			inputmode={amountKeyboard}
			autocomplete="off"
			placeholder={toInput(automatic, home)}
			aria-invalid={Boolean(error)}
			aria-describedby="total-error total-help"
			onfocus={(event) => event.currentTarget.select()}
			bind:value={() => conversion.text ?? '', conversion.write}
		/>
		<FieldError id="total-error" text={error} />
		<Keypad for="total" text={conversion.text ?? ''} currency={home} />
		<div id="total-help" class="line small muted under">
			{#if !conversion.known}
				<span>{m.rate_unknown({ currency })}</span>
			{:else if rate}
				<span class="num">{rateText(rate, currency, home)}{rateDay ? ` · ${rateDay}` : ''}</span>
			{/if}
			{#if automatic}
				<button type="button" class="link tight" onclick={undo}>{m.rate_back({ amount: formatMoney(automatic, home) })}</button>
			{/if}
		</div>
	</div>
{:else if total}
	<div class="line result small muted under">
		<span class="num">{m.rate_is({ amount: formatMoney(total, home) })}</span>
		<button type="button" id="correct" class="link tight" aria-label={m.rate_fix_label({ currency: home })} onclick={correct}>
			{m.rate_fix()}
		</button>
	</div>
{/if}

<style>
	.field {
		margin-top: 0.8rem;
	}
	.line {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.6rem;
	}
	/* Keeps clear of the amount's outline when it has the cursor. */
	.result {
		margin-top: 0.25rem;
	}
	button {
		padding-inline: 0;
	}
</style>
