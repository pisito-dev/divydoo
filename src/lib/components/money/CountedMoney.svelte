<!-- An amount in the list that, when it changes, rises or falls to the new one. -->
<script lang="ts">
	import { countTo } from '#lib/ui/count.svelte.ts';
	import { formatMoney } from '#lib/money/money.ts';

	/** `id`: which amount it is, to know what it said before. */
	let { id, value, currency }: { id: string; value: number; currency: string } = $props();
	// svelte-ignore state_referenced_locally
	const count = countTo(id, () => value);
</script>

{formatMoney(count.current, currency)}
