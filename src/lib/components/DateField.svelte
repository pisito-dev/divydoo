<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import TextField from './TextField.svelte';

	/** `tried`: si ya se ha intentado guardar, y toca señalar lo que falta. */
	let { value = $bindable(), tried }: { value: string; tried: boolean } = $props();
</script>

<TextField id="date" type="date" label={m.field_date()} max="9999-12-31" required error={tried && !value ? m.date_missing() : ''} bind:value />
