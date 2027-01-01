<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import NewExpense from '#lib/components/expenses/NewExpense.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import { watchGroup } from '#lib/data.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
</script>

<main>
	<ScreenTitle title={m.expense_new()} href={resolve('/groups/[id]/[[tab=tab]]', { id })} group={$data?.group} />
	<NewExpense groupId={id} />
</main>
