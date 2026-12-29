<script lang="ts">
	import type { Category } from '#lib/category.ts';
	import { colorStyle } from '#lib/colors.ts';
	import Icon from './Icon.svelte';

	let { category }: { category: Pick<Category, 'icon' | 'color'> } = $props();
</script>

<span class="tile" style={colorStyle(category.color)}><Icon name={category.icon} /></span>

<style>
	.tile {
		background: var(--cat-bg);
		color: var(--cat-ink);
	}
</style>
