<script lang="ts">
	import type { Catalog } from '#lib/expenses/category.ts';
	import { confirmChoice } from '#lib/ui/confirm.svelte.ts';
	import { deleteCategory } from '#lib/data.ts';
	import type { CustomCategory, Expense, Group } from '#lib/db.ts';
	import { tryTo } from '#lib/ui/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import CategoryEditor from './CategoryEditor.svelte';
	import CategoryTile from './CategoryTile.svelte';
	import Icon from '../ui/Icon.svelte';

	interface Props {
		group: Group;
		catalog: Catalog;
		categories: CustomCategory[];
		expenses: Expense[];
	}
	let { group, catalog, categories, expenses }: Props = $props();

	/** Id of the one being edited, or "new". */
	let editing = $state('');
	const done = () => (editing = '');

	async function remove(category: CustomCategory) {
		// Also the ones that are in it without anyone picking it, because of their title.
		const using = () => expenses.filter((expense) => catalog.of(expense).id === category.id).map(({ id }) => id);
		const count = using().length;
		const to = await confirmChoice({
			title: m.category_delete_title({ name: category.name }),
			text: count ? m.category_delete_text({ count }) : m.category_delete_unused(),
			choice: count
				? {
						label: m.category_delete_where(),
						options: [
							{ value: '', label: m.category_delete_auto() },
							...catalog.all.filter(({ id }) => id !== category.id).map(({ id, name }) => ({ value: id, label: name }))
						]
					}
				: undefined,
			action: m.category_delete()
		});
		if (to === undefined) return;
		await tryTo(() => deleteCategory(category.id, to ? { expenses: using(), to } : undefined));
	}
</script>

<h2>{m.categories_custom()}</h2>
<ul class="list">
	{#each categories as category (category.id)}
		<li>
			<button class="row" aria-expanded={editing === category.id} onclick={() => (editing = editing === category.id ? '' : category.id)}>
				<CategoryTile category={{ icon: category.icon, color: category.color ?? 'violet' }} />
				<span class="grow">{category.name}</span>
				<Arrow open={editing === category.id} />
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
			<span class="grow">{m.category_new()}</span>
			<Arrow open={editing === 'new'} muted={false} />
		</button>
		{#if editing === 'new'}
			<div class="panel"><CategoryEditor collapsible {group} {catalog} ondone={done} /></div>
		{/if}
	</li>
</ul>

<style>
	.list .panel {
		padding-top: 0.2rem;
	}
</style>
