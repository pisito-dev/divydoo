<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import FieldError from './FieldError.svelte';

	/** `tried`: si ya se ha intentado guardar, y toca señalar lo que falta. */
	let { value = $bindable(), tried }: { value: string; tried: boolean } = $props();
	const missing = $derived(tried && !value);
</script>

<div class="field">
	<label for="date">{m.field_date()}</label>
	<input id="date" type="date" max="9999-12-31" required aria-invalid={missing} aria-describedby="date-error" bind:value />
	<FieldError id="date-error" text={missing ? m.date_missing() : ''} />
</div>
