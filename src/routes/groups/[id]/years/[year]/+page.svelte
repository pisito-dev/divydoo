<!-- One of the group's past years: what was spent and its months. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createCatalog } from '#lib/expenses/category.ts';
	import FoldedMonths from '#lib/components/expenses/FoldedMonths.svelte';
	import GroupHero from '#lib/components/groups/GroupHero.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import Search, { ENOUGH } from '#lib/components/expenses/Search.svelte';
	import SearchButton from '#lib/components/expenses/SearchButton.svelte';
	import { currentUser, isMe, watchGroup } from '#lib/data.ts';
	import { monthLabel } from '#lib/common/dates.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import { byMonth, movementsOf, spentIn } from '#lib/expenses/movements.ts';
	import { nameIn } from '#lib/people/people.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const year = $derived(page.params.year ?? '');
	const data = $derived(watchGroup(id));
	const searching = $derived(page.url.searchParams.has('search'));

	const group = $derived($data?.group);
	const people = $derived($data?.people ?? []);
	const expenses = $derived($data?.expenses ?? []);
	const nameOf = (personId: string) => nameIn(people, personId);
	const inYear = ({ date }: { date: string }) => date.startsWith(`${year}-`);
	const me = $derived(people.find((p) => isMe(p, $currentUser.email)));
	const catalog = $derived(createCatalog($data?.categories, expenses));
	const gone = $derived(new Set(people.filter((p) => p.leftAt).map((p) => p.id)));
	const inside = $derived(expenses.filter(inYear));
	const movements = $derived(movementsOf(inside, ($data?.payments ?? []).filter(inYear), { me, catalog, nameOf, gone, words: [] }));
	const spent = $derived(spentIn(movements));
</script>

{#snippet searchButton()}<SearchButton groupId={id} href={resolve('/groups/[id]/years/[year]', { id, year })} />{/snippet}

<main>
	{#if group && searching}
		<Search {group} {expenses} {people} {me} {catalog} {nameOf} {gone} {year} />
	{:else}
		<ScreenTitle title={year} href={resolve('/groups/[id]/[[tab=tab]]', { id })} {group} action={inside.length >= ENOUGH ? searchButton : undefined} />
		{#if group && movements.length}
			<!-- Without the balance: debts don't go by years. -->
			{#if spent}
				<GroupHero
					summaryUrl="{resolve('/groups/[id]/summary', { id })}?year={year}"
					color={groupLook(group).color}
					balance={0}
					debts={[]}
					{spent}
					currency={group.currency}
					{nameOf}
				/>
			{/if}
			<FoldedMonths {group} {expenses} months={[...byMonth(movements)]} nameOf={(month) => monthLabel(month, false)} />
		{:else if group}
			<p>{m.year_empty({ year })}</p>
		{/if}
	{/if}
</main>
