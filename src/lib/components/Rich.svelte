<!-- Un texto traducido con partes en **negrita**. Los saltos de línea se respetan. -->
<script lang="ts" module>
	/** Lo que ha escrito alguien, para meterlo en un texto sin que se tome por negrita. */
	export const plain = (text: string) => text.replaceAll('**', '');
</script>

<script lang="ts">
	let { text }: { text: string } = $props();
</script>

{#each text.split('\n') as line, i}{#if i}<br />{/if}{#each line.split('**') as part, j}{#if j % 2}<strong>{part}</strong>{:else}{part}{/if}{/each}{/each}
