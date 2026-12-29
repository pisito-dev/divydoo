<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BackLink from '#lib/components/BackLink.svelte';
	import NewExpense from '#lib/components/NewExpense.svelte';
	import { watchGroup } from '#lib/data.ts';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
</script>

<main>
	<BackLink href={resolve('/g/[id]', { id })} group={$data?.group} />
	<h1>Nuevo gasto</h1>
	<NewExpense groupId={id} />
</main>

<style>
	h1 {
		margin-top: 0.3rem;
	}
</style>
