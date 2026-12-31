<!-- Un texto con las palabras buscadas señaladas. -->
<script lang="ts">
	import { highlight } from '#lib/search.ts';

	let { text, words }: { text: string; words: string[] } = $props();
</script>

{#each highlight(text, words) as part}{#if part.hit}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}

<style>
	mark {
		border-radius: 3px;
		background: light-dark(#ffe08a, #6b5200);
		color: var(--ink);
	}
</style>
