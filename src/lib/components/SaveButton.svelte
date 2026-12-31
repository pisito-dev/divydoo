<!-- The button that saves a whole form and, above it, why it couldn't. -->
<script lang="ts">
	let { label, failure, disabled }: { label: string; failure: string; disabled: boolean } = $props();
</script>

{#if failure}<p class="error" role="alert">{failure}</p>{/if}
<button class="primary wide" {disabled}>{label}</button>
