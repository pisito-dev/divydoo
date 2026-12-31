<!-- Un año anterior del grupo: lo que se gastó y sus meses. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createCatalog } from '#lib/category.ts';
	import BackLink from '#lib/components/BackLink.svelte';
	import FoldedMonths from '#lib/components/FoldedMonths.svelte';
	import GroupHero from '#lib/components/GroupHero.svelte';
	import StickyBar from '#lib/components/StickyBar.svelte';
	import { db, isMe, watchGroup } from '#lib/data.ts';
	import { monthLabel } from '#lib/dates.ts';
	import { groupLook } from '#lib/look.ts';
	import { byMonth, movementsOf, spentIn } from '#lib/movements.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const year = $derived(page.params.year ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;

	const group = $derived($data?.group);
	const people = $derived($data?.people ?? []);
	const expenses = $derived($data?.expenses ?? []);
	const nameOf = (personId: string) => people.find((p) => p.id === personId)?.name ?? m.person_unknown();
	const inYear = ({ date }: { date: string }) => date.startsWith(`${year}-`);
	const movements = $derived(
		movementsOf(expenses.filter(inYear), ($data?.payments ?? []).filter(inYear), {
			me: people.find((p) => isMe(p, $user.email)),
			catalog: createCatalog($data?.categories, expenses),
			nameOf,
			gone: new Set(people.filter((p) => p.leftAt).map((p) => p.id)),
			words: []
		})
	);
	const spent = $derived(spentIn(movements));
</script>

<main>
	<BackLink href={resolve('/groups/[id]/[[tab=tab]]', { id })} {group} />
	<h1>{year}</h1>
	{#if group}<StickyBar title={year} look={groupLook(group)} href={resolve('/groups/[id]/[[tab=tab]]', { id })} place={group.name} />{/if}
	{#if group && movements.length}
		<!-- Sin el saldo: las deudas no van por años. -->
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
</main>
