<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BackLink from '#lib/components/BackLink.svelte';
	import NewExpense from '#lib/components/NewExpense.svelte';
	import { watchGroup } from '#lib/data.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
</script>

<main>
	<BackLink href={resolve('/groups/[id]/[[tab=tab]]', { id })} group={$data?.group} />
	<h1>{m.expense_new()}</h1>
	<NewExpense groupId={id} />
</main>
