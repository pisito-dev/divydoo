<!-- Un importe de la lista que, si cambia, sube o baja hasta el nuevo. -->
<script lang="ts">
	import { countTo } from '#lib/count.svelte.ts';
	import { formatMoney } from '#lib/money.ts';

	/** `id`: de qué importe se trata, para saber cuánto ponía antes. */
	let { id, value, currency }: { id: string; value: number; currency: string } = $props();
	// svelte-ignore state_referenced_locally
	const count = countTo(id, () => value);
</script>

{formatMoney(count.current, currency)}
