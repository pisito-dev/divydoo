<!-- Adding an expense from the home screen: like each group's, but choosing which one. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import GroupPicker from '#lib/components/groups/GroupPicker.svelte';
	import NewExpense, { type ExpenseDraft } from '#lib/components/expenses/NewExpense.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import { watchGroups } from '#lib/data.ts';
	import { suggestedGroup } from '#lib/groups/last-group.ts';
	import { m } from '#lib/paraglide/messages.js';

	const groups = watchGroups();
	const open = $derived(($groups ?? []).filter(({ group }) => !group.archivedAt));
	/** The one suggested on arrival: it shouldn't change on its own if something from another group arrives while typing. */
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
		<!-- The people are different: another form starts, with whatever can be used from the previous one. -->
		{#key id}
			<NewExpense bind:this={form} groupId={id} from={draft} />
		{/key}
	{:else if $groups}
		<p>{m.expense_needs_group()}</p>
		<a class="button primary" href={resolve('/groups/new')}>{m.group_create()}</a>
	{/if}
</main>
