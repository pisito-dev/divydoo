<!-- La flecha al final de una fila. Hacia abajo despliega ahí mismo; hacia la derecha, con `go`, lleva a otra pantalla o abre una ventana. -->
<script lang="ts">
	import Icon from './Icon.svelte';

	/** `open` no hace falta dentro de un <details>: lo sabe el navegador. */
	let { open = false, go = false, muted = true }: { open?: boolean; go?: boolean; muted?: boolean } = $props();
</script>

<span class={{ arrow: !go, open, muted }}><Icon name="chevron-right" /></span>
