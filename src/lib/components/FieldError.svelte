<!--
	Va justo debajo de su campo. El campo lleva aria-invalid y aria-describedby con este id.
	Los formularios calculan sus errores en cada momento y los enseñan tras el primer intento
	de guardar: así desaparecen en cuanto se corrigen.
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
