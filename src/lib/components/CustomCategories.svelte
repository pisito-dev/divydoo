<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import { confirmChoice } from '#lib/confirm.svelte.ts';
	import { deleteCategory } from '#lib/data.ts';
	import type { CustomCategory, Expense, Group } from '#lib/db.ts';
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

<h2>Categorías propias</h2>
<ul class="list">
	{#each categories as category (category.id)}
		<li>
			{#if editing === category.id}
				<div class="panel">
					<CategoryEditor {group} {catalog} {category} ondone={done} ondelete={() => remove(category)} />
				</div>
			{:else}
				<button class="row" onclick={() => (editing = category.id)}>
					<CategoryTile category={{ icon: category.icon, color: category.color ?? 'violet' }} />
					<span class="grow">{category.name}</span>
					<span class="muted"><Icon name="chevron-right" /></span>
				</button>
			{/if}
		</li>
	{/each}
	<li>
		{#if editing === 'new'}
			<div class="panel"><CategoryEditor {group} {catalog} ondone={done} /></div>
		{:else}
			<button class="row new" onclick={() => (editing = 'new')}>
				<span class="tile new"><Icon name="plus" /></span>Nueva categoría
			</button>
		{/if}
	</li>
</ul>
