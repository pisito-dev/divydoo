<!-- A translated text with parts in **bold**. Line breaks are kept. -->
<script lang="ts" module>
	/** Something a person wrote, to put it in a text without it being taken for bold. */
	export const plain = (text: string) => text.replaceAll('**', '');
</script>

<script lang="ts">
	let { text }: { text: string } = $props();
</script>

{#each text.split('\n') as line, i}{#if i}<br />{/if}{#each line.split('**') as part, j}{#if j % 2}<strong>{part}</strong>{:else}{part}{/if}{/each}{/each}
