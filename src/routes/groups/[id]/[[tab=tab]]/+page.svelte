<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { computeBalances, simplifyDebts, spentIn } from '#lib/balances.ts';
	import { createCatalog } from '#lib/category.ts';
	import ArchivedNotice from '#lib/components/ArchivedNotice.svelte';
	import Balances from '#lib/components/Balances.svelte';
	import BackLink from '#lib/components/BackLink.svelte';
	import CategoryTile from '#lib/components/CategoryTile.svelte';
	import CustomCategories from '#lib/components/CustomCategories.svelte';
	import GroupHero from '#lib/components/GroupHero.svelte';
	import GroupSettings from '#lib/components/GroupSettings.svelte';
	import InviteReminder from '#lib/components/InviteReminder.svelte';
	import Movements from '#lib/components/Movements.svelte';
	import People from '#lib/components/People.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import RepeatingList from '#lib/components/RepeatingList.svelte';
	import Search, { clearSearch } from '#lib/components/Search.svelte';
	import { db, isAdmin, isMe, isOwner, syncEnabled, watchGroup } from '#lib/data.ts';
	import { openKeyboard } from '#lib/focus.ts';
	import { linksEnabled } from '#lib/invite-link.svelte.ts';
	import { groupLook } from '#lib/look.ts';
	import { notInvited } from '#lib/people.ts';
	import { closeReminder, isReminderClosed } from '#lib/reminder.ts';

	const tabs = [
		['', 'Gastos'],
		['balances', 'Cuentas'],
		['settings', 'Ajustes']
	] as const;

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
	const tab = $derived(page.params.tab ?? '');

	const group = $derived($data?.group);
	const look = $derived(groupLook(group ?? { name: '' }));
	const owner = $derived(group ? isOwner(group, $user.userId) : false);
	const admin = $derived(group ? isAdmin(group, $user.userId, $data?.members) : false);
	const people = $derived($data?.people ?? []);
	const missing = $derived(syncEnabled && admin && !group?.archivedAt ? notInvited(people) : []);
	const missingIds = $derived(missing.map((p) => p.id));
	/** Cambia al cerrarlo, para volver a mirar lo guardado. */
	let closed = $state(0);
	const remind = $derived(missing.length > 0 && closed >= 0 && !isReminderClosed(id, missingIds));
	const me = $derived(people.find((p) => isMe(p, $user.email)));
	const expenses = $derived($data?.expenses ?? []);
	const payments = $derived($data?.payments ?? []);
	const balances = $derived(computeBalances(people.map((p) => p.id), expenses, payments));
	const debts = $derived(simplifyDebts(balances));
	const catalog = $derived(createCatalog($data?.categories, expenses));
	const spent = $derived(spentIn(expenses));
	const currency = $derived(group?.currency ?? 'EUR');
	const gone = $derived(new Set(people.filter((p) => p.leftAt).map((p) => p.id)));
	const names = $derived(new Map(people.map((p) => [p.id, p.name])));
	const nameOf = (personId: string) => names.get(personId) ?? '¿?';

	const groupUrl = $derived(resolve('/groups/[id]/[[tab=tab]]', { id }));
	let search = $state<Search>();
	const searching = $derived(page.url.searchParams.has('search'));
	async function openSearch(event: MouseEvent) {
		clearSearch(id);
		openKeyboard(event, 'search', 'Buscar');
		await goto(`${groupUrl}?search`, { reset: false });
		search?.focus();
	}

</script>

<main>
	{#if !group || !searching}<BackLink href={resolve('/')} label="Grupos" />{/if}
	{#if $data && !group}
		<h1>No encuentro este grupo</h1>
		<p>Puede que aún no se haya sincronizado en este móvil o que te falte aceptar la invitación.</p>
	{:else if group && searching}
		<Search bind:this={search} {group} {expenses} {people} {me} {catalog} {nameOf} {gone} />
	{:else if group}
		<div class="top">
			<h1 class="title"><CategoryTile category={look} /><span>{group.name}</span></h1>
			<!-- Con pocos se ven todos de un vistazo. -->
			{#if !tab && expenses.length >= 10}
				<button class="link" aria-label="Buscar gastos" onclick={openSearch}><Icon name="search" /></button>
			{/if}
		</div>
		{#if group.archivedAt}<ArchivedNotice {group} members={$data?.members} />{/if}

		<nav class="segmented" aria-label="Secciones del grupo">
			{#each tabs as [key, label] (key)}
				<a
					href={resolve('/groups/[id]/[[tab=tab]]', { id, tab: key || undefined })}
					aria-current={tab === key ? 'page' : undefined}
					data-sveltekit-replacestate
					data-sveltekit-reset="false">{label}</a
				>
			{/each}
		</nav>

		<!-- Al cambiar de pestaña se crea de nuevo: lo anima `changeScreen`. -->
		{#key tab}
			<div class="appear">
				{#if !tab}
					{#if spent}
						<GroupHero groupId={group.id} color={look.color} summaryUrl={resolve('/groups/[id]/summary', { id })} {me} balance={me ? (balances.get(me.id) ?? 0) : 0} {debts} {spent} {currency} {nameOf} />
					{/if}
					{#if remind && group}
						<InviteReminder
							{group}
							{people}
							{missing}
							href={resolve('/groups/[id]/invitations/new', { id })}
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
					<People {group} {people} {owner} inviteUrl={syncEnabled && admin && !group.archivedAt && (linksEnabled || missing.length) ? resolve('/groups/[id]/invitations/new', { id }) : ''} admin={admin && !group.archivedAt} {balances} {expenses} {payments} {catalog} />

					{#if !group.archivedAt}
						<CustomCategories {group} {catalog} {expenses} categories={$data?.categories ?? []} />
					{/if}

					<GroupSettings {group} {admin} {owner} {me} balance={me ? (balances.get(me.id) ?? 0) : 0} {expenses} {payments} {debts} {nameOf} />
				{/if}
			</div>
		{/key}

		{#if tab !== 'settings' && !group.archivedAt}
			<div class="dock"><a class="button primary" href={resolve('/groups/[id]/expenses/new', { id })} onclick={openKeyboard}>Añadir gasto</a></div>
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
	.top button {
		flex: none;
		min-width: 2.75rem;
		min-height: 2.75rem;
		margin: 0.525rem -0.4rem -0.075rem 0; /* a la altura del nombre, sin agrandar la fila */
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
