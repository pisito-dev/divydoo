<script lang="ts">
	import type { Category } from '#lib/expenses/category.ts';
	import { colorStyle } from '#lib/ui/colors.ts';
	import Icon from '../ui/Icon.svelte';

	let { category }: { category: Pick<Category, 'icon' | 'color'> } = $props();
</script>

<span class="tile" style={colorStyle(category.color)}><Icon name={category.icon} /></span>

<style>
	.tile {
		background: var(--cat-bg);
		color: var(--cat-ink);
	}
</style>
