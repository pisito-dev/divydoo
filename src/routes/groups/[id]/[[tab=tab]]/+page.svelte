<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { computeBalances, simplifyDebts, spentIn } from '#lib/money/balances.ts';
	import { createCatalog } from '#lib/expenses/category.ts';
	import ArchivedNotice from '#lib/components/groups/ArchivedNotice.svelte';
	import Balances from '#lib/components/money/Balances.svelte';
	import BackLink from '#lib/components/ui/BackLink.svelte';
	import CategoryTile from '#lib/components/categories/CategoryTile.svelte';
	import CustomCategories from '#lib/components/categories/CustomCategories.svelte';
	import GroupHero from '#lib/components/groups/GroupHero.svelte';
	import GroupSettings from '#lib/components/groups/GroupSettings.svelte';
	import InviteReminder from '#lib/components/people/InviteReminder.svelte';
	import Movements from '#lib/components/expenses/Movements.svelte';
	import People from '#lib/components/people/People.svelte';
	import RepeatingList from '#lib/components/recurring/RepeatingList.svelte';
	import StickyBar from '#lib/components/ui/StickyBar.svelte';
	import Search, { ENOUGH } from '#lib/components/expenses/Search.svelte';
	import SearchButton from '#lib/components/expenses/SearchButton.svelte';
	import { currentUser, isAdmin, isMe, isOwner, syncEnabled, watchGroup } from '#lib/data.ts';
	import { openKeyboard } from '#lib/ui/focus.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import { nameIn, notInvited } from '#lib/people/people.ts';
	import { closeReminder, isReminderClosed } from '#lib/people/invite-reminder.ts';
	import { m } from '#lib/paraglide/messages.js';

	const tabs = [
		['', m.group_tab_expenses()],
		['balances', m.group_tab_balances()],
		['settings', m.group_tab_settings()]
	] as const;

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const tab = $derived(page.params.tab ?? '');

	const group = $derived($data?.group);
	const look = $derived(groupLook(group ?? { name: '' }));
	const owner = $derived(group ? isOwner(group, $currentUser.userId) : false);
	const admin = $derived(group ? isAdmin(group, $currentUser.userId, $data?.members) : false);
	const people = $derived($data?.people ?? []);
	const missing = $derived(syncEnabled && admin && !group?.archivedAt ? notInvited(people) : []);
	const missingIds = $derived(missing.map((p) => p.id));
	/** Changes on closing, to look again at what's saved. */
	let closed = $state(0);
	const remind = $derived(missing.length > 0 && closed >= 0 && !isReminderClosed(id, missingIds));
	const me = $derived(people.find((p) => isMe(p, $currentUser.email)));
	const expenses = $derived($data?.expenses ?? []);
	const payments = $derived($data?.payments ?? []);
	const balances = $derived(computeBalances(people.map((p) => p.id), expenses, payments));
	const myBalance = $derived((me && balances.get(me.id)) ?? 0);
	const debts = $derived(simplifyDebts(balances));
	const catalog = $derived(createCatalog($data?.categories, expenses));
	const spent = $derived(spentIn(expenses));
	const currency = $derived(group?.currency ?? 'EUR');
	const gone = $derived(new Set(people.filter((p) => p.leftAt).map((p) => p.id)));
	const nameOf = (personId: string) => nameIn(people, personId);

	const groupUrl = $derived(resolve('/groups/[id]/[[tab=tab]]', { id }));
	const searching = $derived(page.url.searchParams.has('search'));
</script>

{#snippet searchButton()}
	<!-- With just a few they can all be seen at a glance. -->
	{#if !tab && expenses.length >= ENOUGH}
		<SearchButton groupId={id} href={groupUrl} />
	{/if}
{/snippet}

<main>
	{#if !group || !searching}<BackLink href={resolve('/')} label={m.back_groups()} />{/if}
	{#if $data && !group}
		<h1>{m.group_missing()}</h1>
		<p>{m.group_missing_text()}</p>
	{:else if group && searching}
		<Search {group} {expenses} {people} {me} {catalog} {nameOf} {gone} />
	{:else if group}
		<div class="top">
			<h1 class="title"><CategoryTile category={look} /><span>{group.name}</span></h1>
			{@render searchButton()}
		</div>
		<StickyBar title={group.name} {look} href={resolve('/')} place={m.back_groups()} action={searchButton} />
		{#if group.archivedAt}<ArchivedNotice {group} members={$data?.members} />{/if}

		<nav class="segmented" aria-label={m.group_sections()}>
			{#each tabs as [key, label] (key)}
				<a
					href={resolve('/groups/[id]/[[tab=tab]]', { id, tab: key || undefined })}
					aria-current={tab === key ? 'page' : undefined}
					data-sveltekit-replacestate
					data-sveltekit-reset="false">{label}</a
				>
			{/each}
		</nav>

		<!-- Switching tabs creates it again: `changeScreen` animates it. So does another group, from a notification: nothing half-written carries over. -->
		{#key `${id}/${tab}`}
			<div class="appear">
				{#if !tab}
					{#if spent}
						<GroupHero
							groupId={group.id}
							color={look.color}
							summaryUrl={resolve('/groups/[id]/summary', { id })}
							balance={myBalance}
							{me}
							{debts}
							{spent}
							{currency}
							{nameOf}
						/>
					{/if}
					{#if remind && group}
						<InviteReminder
							{group}
							{people}
							{missing}
							href={resolve('/groups/[id]/people/new', { id })}
							compact={expenses.length + payments.length > 0}
							onclose={() => {
								closeReminder(id, missingIds);
								closed += 1;
							}}
						/>
					{/if}
					{#if !group.archivedAt}<RepeatingList {group} {expenses} {catalog} {gone} />{/if}
					<Movements waiting={remind} {catalog} {group} {expenses} {payments} {me} {nameOf} {gone} />
				{:else if tab === 'balances'}
					<Balances {group} {people} {balances} {debts} {me} {expenses} {payments} fullNameOf={nameOf} />
				{:else}
					<People {group} {people} {owner} {missing} admin={admin && !group.archivedAt} {balances} {expenses} {payments} {catalog} />

					{#if !group.archivedAt}
						<CustomCategories {group} {catalog} {expenses} categories={$data?.categories ?? []} />
					{/if}

					<GroupSettings {group} {admin} {owner} {me} {people} balance={myBalance} {expenses} {payments} {debts} {nameOf} />
				{/if}
			</div>
		{/key}

		{#if tab !== 'settings' && !group.archivedAt}
			<div class="dock"><a class="button primary" href={resolve('/groups/[id]/expenses/new', { id })} onclick={openKeyboard}>{m.expense_add()}</a></div>
		{/if}
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.6rem;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.top > :global(button) {
		flex: none;
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: 0.525rem -0.4rem -0.075rem 0; /* level with the name, without making the row taller */
	}
	.title {
		display: flex;
		align-items: center;
		gap: 0.7rem;
	}
	.title > span:last-child {
		min-width: 0;
	}
	nav {
		margin-top: 1rem;
	}
</style>
