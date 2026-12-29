<!-- En qué grupo va el gasto. Se despliega con los demás. -->
<script lang="ts">
	import type { Group } from '#lib/db.ts';
	import { groupLook } from '#lib/look.ts';
	import CategoryTile from './CategoryTile.svelte';
	import Icon from './Icon.svelte';

	let { groups, value, onchoose }: { groups: Group[]; value: string; onchoose: (id: string) => void } = $props();

	let open = $state(false);
	const current = $derived(groups.find((group) => group.id === value));
</script>

<div class="field" role="group" aria-labelledby="group-caption">
	<span id="group-caption" class="caption">Grupo</span>
	<details class="list" bind:open>
		<summary class="row">
			{#if current}<CategoryTile category={groupLook(current)} />{/if}
			<span class="grow">{current?.name}</span>
			<span class="arrow muted"><Icon name="chevron-right" /></span>
		</summary>
		<ul>
			{#each groups.filter((group) => group.id !== value) as group (group.id)}
				<li>
					<button
						type="button"
						class="row"
						onclick={() => {
							open = false;
							onchoose(group.id);
						}}
					>
						<CategoryTile category={groupLook(group)} />
						<span class="grow">{group.name}</span>
					</button>
				</li>
			{/each}
		</ul>
	</details>
</div>

<style>
	.field {
		margin-top: 1.2rem;
	}
	.caption {
		font-weight: 650;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		border-top: 1px solid var(--line);
	}
</style>
