<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import { confirmChoice } from '#lib/confirm.svelte.ts';
	import { adoptCategory, deleteCategory, watchOtherCategories } from '#lib/data.ts';
	import type { CustomCategory, Expense, Group } from '#lib/db.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import CategoryEditor from './CategoryEditor.svelte';
	import CategoryTile from './CategoryTile.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		group: Group;
		catalog: Catalog;
		categories: CustomCategory[];
		expenses: Expense[];
	}
	let { group, catalog, categories, expenses }: Props = $props();

	/** Id de la que se edita, o «new». */
	let editing = $state('');
	const done = () => (editing = '');

	const known = $derived(watchOtherCategories(group.id));
	const others = $derived(($known ?? []).filter(({ name }) => !catalog.named(name)));
	async function adopt({ id, name }: CustomCategory) {
		const copy = await adoptCategory(group, id);
		toast.show(`${name}, añadida al grupo`, () => deleteCategory(copy));
	}

	async function remove(category: CustomCategory) {
		// También los que están en ella sin que nadie la eligiera, por su concepto.
		const using = () => expenses.filter((expense) => catalog.of(expense).id === category.id).map(({ id }) => id);
		const count = using().length;
		const to = await confirmChoice({
			title: `¿Eliminar la categoría ${category.name}?`,
			text: count ? `Sus gastos (${count}) no se eliminan.` : 'Ningún gasto la usa.',
			choice: count
				? {
						label: '¿A qué categoría pasamos sus gastos?',
						options: [
							{ value: '', label: 'Elegir automáticamente' },
							...catalog.all.filter(({ id }) => id !== category.id).map(({ id, name }) => ({ value: id, label: name }))
						]
					}
				: undefined,
			action: 'Eliminar categoría'
		});
		if (to === undefined) return;
		await deleteCategory(category.id, to ? { expenses: using(), to } : undefined);
	}
</script>

<h2>Categorías personalizadas</h2>
<ul class="list">
	{#each categories as category (category.id)}
		<li>
			<button class="row" aria-expanded={editing === category.id} onclick={() => (editing = editing === category.id ? '' : category.id)}>
				<CategoryTile category={{ icon: category.icon, color: category.color ?? 'violet' }} />
				<span class="grow">{category.name}</span>
				<span class={['arrow', 'muted', { open: editing === category.id }]}><Icon name="chevron-right" /></span>
			</button>
			{#if editing === category.id}
				<div class="panel">
					<CategoryEditor collapsible {group} {catalog} {category} ondone={done} ondelete={() => remove(category)} />
				</div>
			{/if}
		</li>
	{/each}
	<li>
		<button class="row new" aria-expanded={editing === 'new'} onclick={() => (editing = editing === 'new' ? '' : 'new')}>
			<span class="tile new"><Icon name="plus" /></span>
			<span class="grow">Nueva categoría</span>
			<span class={['arrow', { open: editing === 'new' }]}><Icon name="chevron-right" /></span>
		</button>
		{#if editing === 'new'}
			<div class="panel">
				{#if others.length}
					<h3>De tus otros grupos</h3>
					<ul class="known">
						{#each others as category (category.id)}
							<li>
								<CategoryTile category={{ icon: category.icon, color: category.color ?? 'violet' }} />
								<span class="grow">{category.name}</span>
								<button class="link" aria-label="Añadir {category.name}" onclick={() => adopt(category)}>Añadir</button>
							</li>
						{/each}
					</ul>
					<h3>O crea otra</h3>
				{/if}
				<CategoryEditor collapsible {group} {catalog} ondone={done} />
			</div>
		{/if}
	</li>
</ul>

<style>
	.list .panel {
		padding-top: 0.2rem;
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
		color: var(--muted);
	}
	.known {
		margin: 0 0 1.2rem;
		padding: 0;
		list-style: none;
	}
	.known li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding-block: 0.3rem;
	}
</style>
