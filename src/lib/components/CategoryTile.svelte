<script lang="ts">
	import type { Category } from '#lib/category.ts';
	import { colorStyle } from '#lib/colors.ts';
	import Icon from './Icon.svelte';

	let { category }: { category: Pick<Category, 'icon' | 'color'> } = $props();
</script>

<span style={colorStyle(category.color)}><Icon name={category.icon} /></span>

<style>
	span {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 12px;
		background: var(--cat-bg);
		color: var(--cat-ink);
	}
</style>
