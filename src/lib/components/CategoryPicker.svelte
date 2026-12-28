<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import type { Group } from '#lib/db.ts';
	import CategoryEditor from './CategoryEditor.svelte';
	import CategoryTile from './CategoryTile.svelte';

	interface Props {
		group: Group;
		catalog: Catalog;
		title: string;
		/** Id elegido a mano, o vacío si es automática. */
		value: string;
	}
	let { group, catalog, title, value = $bindable() }: Props = $props();

	let open = $state(false);
	let creating = $state(false);
	const chosen = $derived(catalog.get(value));
	const current = $derived(chosen ?? catalog.guess(title));

	function choose(id: string) {
		value = id;
		open = creating = false;
	}
</script>

<div class="field" role="group" aria-labelledby="category-caption">
	<span id="category-caption" class="caption">Categoría</span>
	<details bind:open>
		<summary>
			<CategoryTile category={current} />
			<span class="grow name">
				{current.name}<br />
				<span class="small muted">{chosen ? 'Elegida a mano' : 'Automática'}</span>
			</span>
			<span class="change">{open ? 'Plegar' : 'Cambiar'}</span>
		</summary>
		{#if creating}
			<div class="creating">
				<CategoryEditor {group} {catalog} ondone={(id) => (id ? choose(id) : (creating = false))} />
			</div>
		{:else}
			<fieldset>
				<legend class="hidden">Categoría</legend>
				<div class="grid">
					{#each catalog.all as category (category.id)}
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
					{/each}
					<button type="button" class="new" onclick={() => (creating = true)}>
						<span class="cross" aria-hidden="true">+</span>
						Nueva
					</button>
				</div>
				{#if chosen}
					<button type="button" class="link" onclick={() => choose('')}>Volver a la automática</button>
				{/if}
			</fieldset>
		{/if}
	</details>
</div>

<style>
	.caption {
		font-weight: 650;
	}
	details {
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	summary {
		gap: 0.75rem;
		padding: 0.5rem 0.9rem 0.5rem 0.6rem;
		color: var(--ink);
		list-style: none;
		line-height: 1.25;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.change {
		color: var(--brand);
		font-weight: 650;
	}
	fieldset {
		padding: 0.3rem 0.6rem 0.7rem;
	}
	.hidden,
	input[type='radio'] {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		opacity: 0;
	}
	.creating {
		padding: 0.6rem 0.9rem 1rem;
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
	.link {
		margin-top: 0.3rem;
	}
</style>
