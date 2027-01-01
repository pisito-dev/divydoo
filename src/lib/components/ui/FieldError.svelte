<!--
	Goes right below its field, which carries aria-invalid and aria-describedby with this id. Forms work out their
	errors all the time and show them after the first attempt to save: that way they go away as soon as they're
	fixed.
-->
<script lang="ts">
	let { id, text }: { id: string; text?: string } = $props();
</script>

{#if text}<p {id} class="error small under" role="alert">{text}</p>{/if}

<style>
	p {
		margin: 0;
	}
</style>
