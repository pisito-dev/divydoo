<!-- El botón que guarda un formulario entero y, encima, por qué no se ha podido. -->
<script lang="ts">
	let { label, failure, disabled }: { label: string; failure: string; disabled: boolean } = $props();
</script>

{#if failure}<p class="error" role="alert">{failure}</p>{/if}
<button class="primary wide" {disabled}>{label}</button>
