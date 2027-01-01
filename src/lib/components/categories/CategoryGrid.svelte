<!-- Categories to choose one from, in columns. -->
<script lang="ts">
	import type { Category } from '#lib/expenses/category.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CategoryTile from './CategoryTile.svelte';

	interface Props {
		categories: Category[];
		/** The chosen one's id. */
		current: string;
		onchoose: (id: string) => void;
		/** Adds, at the end, the button to create another. */
		onnew?: () => void;
	}
	let { categories, current, onchoose, onnew }: Props = $props();
</script>

<div class={{ grid: true, endless: onnew }}>
	{#each categories as category (category.id)}
		<label>
			<input type="radio" name="category" checked={current === category.id} onclick={() => onchoose(category.id)} />
			<CategoryTile {category} />
			<span class="text">{category.name}</span>
		</label>
	{/each}
	{#if onnew}
		<button type="button" class="new" onclick={onnew}>
			<span class="cross" aria-hidden="true">+</span>
			{m.category_new_short()}
		</button>
	{/if}
</div>

<style>
	input[type='radio'] {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		opacity: 0;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.15rem 0.3rem;
	}
	@media (min-width: 34rem) {
		.grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	/* On a phone, everything slightly smaller and each column as wide as its longest word, so that none gets split. */
	@media (min-width: 22em) and (max-width: 27em) {
		.grid {
			grid-template-columns: repeat(2, minmax(min-content, 1fr));
		}
		.grid > label {
			gap: 0.35rem;
			font-size: 0.83rem;
		}
		.grid > label > :global(.tile),
		.grid .cross {
			width: 2.3rem;
			height: 2.3rem;
		}
		/* These are written by people: they can be endless. */
		.endless .text {
			overflow-wrap: anywhere;
		}
	}
	label,
	.new {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 0.45rem;
		min-height: 0;
		padding: 0.25rem;
		border: 0;
		border-radius: 14px;
		background: none;
		font-size: 0.88rem;
		font-weight: 550;
		line-height: 1.15;
		text-align: left;
		cursor: pointer;
	}
	.text {
		min-width: 0;
		overflow-wrap: break-word;
		hyphens: auto;
	}
	.new {
		color: var(--brand);
	}
	.cross {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border: 1.5px dashed currentColor;
		border-radius: 12px;
		font-size: 1.4rem;
		font-weight: 400;
	}
	label:hover {
		background: var(--tint);
	}
	label:has(:checked) {
		background: var(--brand);
		color: var(--on-brand);
	}
	label:has(:focus-visible) {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
	}
</style>
