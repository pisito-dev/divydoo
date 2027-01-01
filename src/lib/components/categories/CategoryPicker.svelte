<script lang="ts">
	import type { Catalog } from '#lib/expenses/category.ts';
	import { watchOtherCategories } from '#lib/data.ts';
	import type { Group } from '#lib/db.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import CategoryEditor from './CategoryEditor.svelte';
	import CategoryGrid from './CategoryGrid.svelte';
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
				<CategoryGrid categories={catalog.common} current={current.id} onchoose={choose} />
				<!-- When choosing it doesn't matter whether it's already the group's or from another of yours. -->
				<p class="custom">{m.category_custom()}</p>
				<CategoryGrid categories={[...catalog.custom, ...others]} current={current.id} onchoose={choose} onnew={() => (creating = true)} />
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
	.creating {
		padding: 0.9rem 0.82rem 1rem;
	}
	.name {
		overflow-wrap: anywhere;
	}
	.custom {
		margin: 0.9rem 0.25rem 0.4rem;
		font-weight: 650;
		color: var(--muted);
	}
	.link {
		margin-top: 0.3rem;
	}
</style>
