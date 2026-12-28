<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import type { Group } from '#lib/db.ts';
	import CategoryEditor from './CategoryEditor.svelte';
	import Icon from './Icon.svelte';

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

<details bind:open>
	<summary>
		<span class="tile"><Icon name={current.icon} /></span>
		<span class="grow name">
			{current.name}<br />
			<span class="small muted">{chosen ? 'Elegida a mano' : 'Categoría automática'}</span>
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
						<Icon name={category.icon} />
						{category.name}
					</label>
				{/each}
				<button type="button" class="new" onclick={() => (creating = true)}>
					<span aria-hidden="true">+</span>
					Nueva
				</button>
			</div>
			{#if chosen}
				<button type="button" class="link" onclick={() => choose('')}>Volver a la automática</button>
			{/if}
		</fieldset>
	{/if}
</details>

<style>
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
	.tile {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 12px;
		background: var(--tint);
		color: var(--brand);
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
	.new {
		display: grid;
		align-content: center;
		gap: 0.1rem;
		min-height: 4.4rem;
		padding: 0.4rem 0.2rem;
		border: 1.5px dashed var(--line);
		border-radius: 12px;
		background: none;
		color: var(--brand);
		font-size: 0.82rem;
	}
	.new span {
		font-size: 1.5rem;
		line-height: 1.1;
		font-weight: 400;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5.6rem, 1fr));
		gap: 0.4rem;
	}
	label {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: center;
		gap: 0.25rem;
		min-height: 4.4rem;
		padding: 0.4rem 0.2rem;
		border-radius: 12px;
		font-size: 0.82rem;
		font-weight: 550;
		text-align: center;
		overflow-wrap: anywhere;
		cursor: pointer;
	}
	label :global(svg) {
		color: var(--brand);
	}
	label:hover {
		background: var(--tint);
	}
	label:has(:checked) {
		background: var(--brand);
		color: var(--on-brand);
	}
	label:has(:checked) :global(svg) {
		color: inherit;
	}
	label:has(:focus-visible) {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
	}
	.link {
		margin-top: 0.3rem;
	}
</style>
