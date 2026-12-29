<!--
	Cuánto es el gasto en la moneda del grupo. Se calcula solo y va como texto: el campo sale si se
	quiere corregir, por ejemplo con lo que cobró el banco, o si no hay cambio para esa moneda.
-->
<script lang="ts">
	import type { Conversion } from '#lib/conversion.svelte.ts';
	import { focusField } from '#lib/focus.ts';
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

	function correct() {
		conversion.write(total ? toInput(total, home) : '');
		void focusField('total');
	}
	function undo() {
		conversion.useAutomatic();
		void focusField('correct');
	}
</script>

{#if conversion.typing}
	<div class="field">
		<label for="total">Importe en {home}</label>
		<input
			id="total"
			class="num"
			inputmode="decimal"
			autocomplete="off"
			placeholder={toInput(automatic, home)}
			aria-invalid={Boolean(error)}
			aria-describedby="total-error total-help"
			onfocus={(event) => event.currentTarget.select()}
			bind:value={() => conversion.text ?? '', conversion.write}
		/>
		<FieldError id="total-error" text={error} />
		<div id="total-help" class="line small muted under">
			{#if !conversion.known}
				<span>No hay cambio para {currency}: escríbelo tú.</span>
			{:else if rate}
				<span class="num">{rateText(rate, currency, home)}{rateDay ? ` · ${rateDay}` : ''}</span>
			{/if}
			{#if automatic}
				<button type="button" class="link tight" onclick={undo}>Volver a {formatMoney(automatic, home)}</button>
			{/if}
		</div>
	</div>
{:else if total}
	<div class="line result small muted under">
		<span class="num">Son {formatMoney(total, home)}</span>
		<button type="button" id="correct" class="link tight" aria-label="Corregir el importe en {home}" onclick={correct}>
			Corregir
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
	/* Sin pegarse al borde del importe cuando tiene el cursor. */
	.result {
		margin-top: 0.25rem;
	}
	button {
		padding-inline: 0;
	}
</style>
