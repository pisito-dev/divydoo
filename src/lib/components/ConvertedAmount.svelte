<!-- Cuánto es el gasto en la moneda del grupo. Sale solo, pero se puede escribir lo que cobró el banco. -->
<script lang="ts">
	import type { Conversion } from '#lib/conversion.svelte.ts';
	import { formatMoney, toInput } from '#lib/money.ts';
	import { rateText } from '#lib/rates.ts';
	import FieldError from './FieldError.svelte';

	interface Props {
		conversion: Conversion;
		/** La del gasto. */
		currency: string;
		/** La del grupo. */
		home: string;
		error: string;
	}
	let { conversion, currency, home, error }: Props = $props();
	const { rate, rateDay, total, automatic } = $derived(conversion);
</script>

<div class="field">
	<label for="total">Importe en {home}</label>
	<input
		id="total"
		class="num"
		inputmode="decimal"
		autocomplete="off"
		placeholder={toInput(0, home)}
		aria-invalid={Boolean(error)}
		aria-describedby="total-error total-help"
		onfocus={(event) => event.currentTarget.select()}
		onblur={() => automatic && !conversion.text?.trim() && conversion.clear()}
		bind:value={() => conversion.text ?? (total ? toInput(total, home) : ''), conversion.write}
	/>
	<FieldError id="total-error" text={error} />
	<p id="total-help" class="small muted under">
		{#if rate}
			<span class="num">{rateText(rate, currency, home)}{rateDay ? ` · ${rateDay}` : ''}</span>
		{:else if !conversion.known}
			<span>Aún no hay cambio para esta moneda.</span>
		{/if}
		{#if conversion.manual && automatic}
			<button type="button" class="link tight" onclick={conversion.useAutomatic}>Volver a {formatMoney(automatic, home)}</button>
		{/if}
	</p>
</div>

<style>
	p {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.6rem;
		margin: 0;
	}
	button {
		padding-inline: 0;
	}
</style>
