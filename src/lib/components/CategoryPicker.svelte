<script lang="ts">
	import { categories, categoryNames, type Category } from '#lib/category.ts';
	import Icon from './Icon.svelte';

	/** `value` vacío: automática. `guess` es la que se usaría en ese caso. */
	let { value = $bindable(), guess }: { value: Category | ''; guess: Category } = $props();

	let open = $state(false);
	const current = $derived(value || guess);
</script>

<details bind:open>
	<summary>
		<span class="tile"><Icon name={current} /></span>
		<span class="grow">
			{categoryNames[current]}<br />
			<span class="small muted">{value ? 'Elegida a mano' : 'Categoría automática'}</span>
		</span>
		<span class="change">{open ? 'Plegar' : 'Cambiar'}</span>
	</summary>
	<fieldset>
		<legend class="hidden">Categoría</legend>
		<div class="grid">
			{#each categories as category (category)}
				<label>
					<input
						type="radio"
						name="category"
						checked={current === category}
						onclick={() => {
							value = category;
							open = false;
						}}
					/>
					<Icon name={category} />
					{categoryNames[category]}
				</label>
			{/each}
		</div>
		{#if value}
			<button
				type="button"
				class="link"
				onclick={() => {
					value = '';
					open = false;
				}}>Volver a la automática</button
			>
		{/if}
	</fieldset>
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
