<!-- Añadir un gasto desde la portada: como el de cada grupo, pero eligiendo en cuál. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import GroupPicker from '#lib/components/GroupPicker.svelte';
	import NewExpense, { type ExpenseDraft } from '#lib/components/NewExpense.svelte';
	import ScreenTitle from '#lib/components/ScreenTitle.svelte';
	import { watchGroups } from '#lib/data.ts';
	import { suggestedGroup } from '#lib/last-group.ts';
	import { m } from '#lib/paraglide/messages.js';

	const groups = watchGroups();
	const open = $derived(($groups ?? []).filter(({ group }) => !group.archivedAt));
	/** El que se propuso al llegar: que no cambie solo si entra algo de otro grupo mientras se escribe. */
	let first = $state('');
	$effect(() => {
		if (!first) first = suggestedGroup(open)?.group.id ?? '';
	});
	let chosen = $state('');
	const id = $derived(open.find(({ group }) => group.id === (chosen || first))?.group.id);

	let form = $state<NewExpense>();
	let draft = $state.raw<ExpenseDraft>();
	function choose(groupId: string) {
		draft = form?.draft() ?? draft;
		chosen = groupId;
	}
</script>

<main>
	<ScreenTitle title={m.expense_new()} href={resolve('/')} label={m.back_groups()} />
	{#if id}
		{#if open.length > 1}
			<GroupPicker groups={open.map(({ group }) => group)} value={id} onchoose={choose} />
		{/if}
		<!-- La gente es otra: se empieza otro formulario, con lo que se pueda aprovechar del anterior. -->
		{#key id}
			<NewExpense bind:this={form} groupId={id} from={draft} />
		{/key}
	{:else if $groups}
		<p>{m.expense_needs_group()}</p>
		<a class="button primary" href={resolve('/groups/new')}>{m.group_create()}</a>
	{/if}
</main>
