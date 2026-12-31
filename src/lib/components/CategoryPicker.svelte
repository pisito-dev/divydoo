<script lang="ts">
	import type { Catalog, Category } from '#lib/category.ts';
	import { watchOtherCategories } from '#lib/data.ts';
	import type { Group } from '#lib/db.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from './Arrow.svelte';
	import CategoryEditor from './CategoryEditor.svelte';
	import CategoryTile from './CategoryTile.svelte';

	interface Props {
		group: Group;
		catalog: Catalog;
		title: string;
		/** Id picked by hand, or empty if automatic. It may belong to another group: it's copied to this one on saving. */
		value: string;
	}
	let { group, catalog, title, value = $bindable() }: Props = $props();

	let open = $state(false);
	let creating = $state(false);
	const known = $derived(watchOtherCategories(group.id));
	const foreign = $derived(($known ?? []).map((category) => ({ ...category, color: category.color ?? 'violet' })));
	const others = $derived(foreign.filter(({ name }) => !catalog.named(name)));
	const chosen = $derived(catalog.get(value) ?? foreign.find(({ id }) => id === value));
	const current = $derived(chosen ?? catalog.guess(title));

	function choose(id: string) {
		value = id;
		open = creating = false;
	}
</script>

{#snippet option(category: Category)}
	<label>
		<input
			type="radio"
			name="category"
			checked={current.id === category.id}
			onclick={() => choose(category.id)}
		/>
		<CategoryTile {category} />
		<span class="text">{category.name}</span>
	</label>
{/snippet}

<div class="field" role="group" aria-labelledby="category-caption">
	<span id="category-caption" class="caption">{m.category()}</span>
	<details class="list" bind:open>
		<summary class="row">
			<CategoryTile category={current} />
			<span class="grow name">
				{current.name}<br />
				<span class="small muted">{chosen ? m.category_manual() : m.category_auto()}</span>
			</span>
			<Arrow />
		</summary>
		{#if creating}
			<div class="creating">
				<CategoryEditor {group} {catalog} ondone={(id) => (id ? choose(id) : (creating = false))} />
			</div>
		{:else}
			<fieldset>
				<legend class="hidden">{m.category()}</legend>
				<div class="grid">
					{#each catalog.common as category (category.id)}{@render option(category)}{/each}
				</div>
				<!-- When choosing it doesn't matter whether it's already the group's or from another of yours. -->
				<p class="custom">{m.category_custom()}</p>
				<div class="grid">
					{#each [...catalog.custom, ...others] as category (category.id)}{@render option(category)}{/each}
					<button type="button" class="new" onclick={() => (creating = true)}>
						<span class="cross" aria-hidden="true">+</span>
						{m.category_new_short()}
					</button>
				</div>
				{#if chosen}
					<button type="button" class="link" onclick={() => choose('')}>{m.category_back_auto()}</button>
				{/if}
			</fieldset>
		{/if}
	</details>
</div>

<style>
	summary {
		font-weight: 400;
		line-height: 1.25;
	}
	fieldset,
	.creating {
		border-top: 1px solid var(--line);
	}
	fieldset {
		padding: 0.6rem;
	}
	input[type='radio'] {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		opacity: 0;
	}
	.creating {
		padding: 0.9rem 0.82rem 1rem;
	}
	.name {
		overflow-wrap: anywhere;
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
		.custom + .grid .text {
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
	.custom {
		margin: 0.9rem 0.25rem 0.4rem;
		font-weight: 650;
		color: var(--muted);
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
	.link {
		margin-top: 0.3rem;
	}
</style>
