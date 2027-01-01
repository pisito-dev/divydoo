<!-- What's been spent on each category, with a bar to compare them. -->
<script lang="ts">
	import type { Category } from '#lib/expenses/category.ts';
	import { colorStyle } from '#lib/ui/colors.ts';
	import { locale } from '#lib/common/locale.svelte.ts';
	import CategoryTile from '../categories/CategoryTile.svelte';

	interface Props {
		/** From most to least. */
		categories: [Category, number][];
		total: number;
		money: (amount: number) => string;
	}
	let { categories, total, money }: Props = $props();

	const percent = (amount: number) => (amount / total).toLocaleString(locale(), { style: 'percent', maximumFractionDigits: 0 });
</script>

<ul class="list">
	{#each categories as [category, amount] (category.id)}
		<li class="line" style={colorStyle(category.color)}>
			<div class="tile"><CategoryTile {category} /></div>
			<span class="grow category"><span class="cut">{category.name}</span><span class="small muted num">{percent(amount)}</span></span>
			<strong class="num">{money(amount)}</strong>
			<span class="track" aria-hidden="true">
				<span style:width="{(amount / categories[0][1]) * 100}%"></span>
			</span>
		</li>
	{/each}
</ul>

<style>
	.line {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.3rem 0.75rem;
		padding: 0.7rem 0.82rem;
	}
	.tile {
		grid-row: span 2;
	}
	.category {
		display: flex;
		align-items: baseline;
		gap: 0.35em;
	}
	.track {
		grid-column: 2 / -1;
		height: 0.5rem;
		border-radius: 99px;
		background: var(--tint);
	}
	.track span {
		display: block;
		height: 100%;
		min-width: 0.5rem;
		border-radius: 99px;
		background: var(--cat-bar);
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.line {
			display: flex;
			flex-wrap: wrap;
		}
		.line > .tile {
			display: none;
		}
		.line > .grow,
		.track {
			flex: 1 0 100%;
		}
	}
</style>
