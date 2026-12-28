<script lang="ts">
	import type { Catalog } from '#lib/category.ts';
	import { confirmChoice } from '#lib/confirm.svelte.ts';
	import { deleteCategory } from '#lib/data.ts';
	import type { CustomCategory, Expense, Group } from '#lib/db.ts';
	import CategoryEditor from './CategoryEditor.svelte';
	import CategoryTile from './CategoryTile.svelte';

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
			title: `¿Borrar la categoría ${category.name}?`,
			text: count
				? `La ${count === 1 ? 'usa 1 gasto, que no se borra' : `usan ${count} gastos, que no se borran`}. Desaparece para todo el grupo.`
				: 'No la usa ningún gasto. Desaparece para todo el grupo.',
			choice: count
				? {
						label: count === 1 ? 'Pasar el gasto a' : 'Pasar los gastos a',
						options: [
							{ value: '', label: 'Automática, según el concepto' },
							...catalog.all.filter(({ id }) => id !== category.id).map(({ id, name }) => ({ value: id, label: name }))
						]
					}
				: undefined,
			action: 'Borrar categoría'
		});
		if (to === undefined) return;
		await deleteCategory(category.id, to ? { expenses: using(), to } : undefined);
	}
</script>

<h2>Categorías del grupo</h2>
{#if categories.length}
	<ul class="list">
		{#each categories as category (category.id)}
			<li>
				{#if editing === category.id}
					<div class="editing"><CategoryEditor {group} {catalog} {category} ondone={done} /></div>
				{:else}
					<div class="row">
						<CategoryTile category={{ icon: category.icon, color: category.color ?? 'violet' }} />
						<span class="grow">{category.name}</span>
						<button class="link" aria-label="Editar {category.name}" onclick={() => (editing = category.id)}>Editar</button>
						<button class="link error" aria-label="Borrar {category.name}" onclick={() => remove(category)}>Borrar</button>
					</div>
				{/if}
			</li>
		{/each}
	</ul>
{:else if editing !== 'new'}
	<p class="muted small">Además de las que ya vienen, puedes crear las vuestras.</p>
{/if}
{#if editing === 'new'}
	<div class="editing new"><CategoryEditor {group} {catalog} ondone={done} /></div>
{:else}
	<button class="add" onclick={() => (editing = 'new')}>Nueva categoría</button>
{/if}

<style>
	.editing {
		padding: 1rem;
	}
	.new {
		margin-top: 0.75rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius);
	}
	.add {
		margin-top: 0.75rem;
	}
</style>
