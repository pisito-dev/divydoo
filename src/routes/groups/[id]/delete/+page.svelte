<!-- Deleting a group: what gets lost and, if there are more people in it, typing its name first, so that it isn't done by accident. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { askArchive } from '#lib/groups/ask-archive.ts';
	import { computeBalances, simplifyDebts } from '#lib/money/balances.ts';
	import InfoRow from '#lib/components/ui/InfoRow.svelte';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import TypeToConfirm from '#lib/components/ui/TypeToConfirm.svelte';
	import { currentUser, deleteGroup, isMe, isOwner, watchGroup } from '#lib/data.ts';
	import { listOf } from '#lib/common/locale.svelte.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { nameIn, present } from '#lib/people/people.ts';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const settings = $derived(resolve('/groups/[id]/[[tab=tab]]', { id, tab: 'settings' }));

	const group = $derived($data?.group);
	const people = $derived($data?.people ?? []);
	const expenses = $derived($data?.expenses ?? []);
	const payments = $derived($data?.payments ?? []);
	const lost = $derived(
		listOf([
			...(expenses.length ? [m.expenses_count({ count: expenses.length })] : []),
			...(payments.length ? [m.payments_count({ count: payments.length })] : [])
		])
	);

	const balances = $derived(computeBalances(people.map((p) => p.id), expenses, payments));
	const debts = $derived(simplifyDebts(balances));
	/** Whether someone else loses something. */
	const shared = $derived(Boolean(lost) && (present(people).length > 1 || debts.length > 0));
	const me = $derived(people.find((p) => isMe(p, $currentUser.email)));
	const mine = $derived((me && balances.get(me.id)) ?? 0);
	const amount = $derived(formatMoney(Math.abs(mine), group?.currency ?? 'EUR'));
	const mineText = $derived(mine > 0 ? m.account_owed({ amount }) : mine < 0 ? m.account_owes({ amount }) : '');
	const nameOf = (personId: string) => nameIn(people, personId);

	async function remove() {
		await deleteGroup(id);
		await goto(resolve('/'), { replace: true });
	}

	async function archive() {
		if (group && (await askArchive(group, debts, nameOf))) await goto(resolve('/groups/[id]/[[tab=tab]]', { id }), { replace: true });
	}
</script>

<main>
	<ScreenTitle title={m.group_delete()} href={settings} {group} />
	{#if group && !isOwner(group, $currentUser.userId)}
		<p>{m.group_delete_only_owner()}</p>
	{:else if group}
		<p>{present(people).length > 1 ? m.group_delete_for({ count: present(people).length }) : m.group_delete_alone()}</p>
		{#if lost}
			<ul class="list">
				<InfoRow icon="coins" text={m.group_delete_lost()}><strong>{lost}</strong></InfoRow>
				{#if debts.length}<InfoRow icon="users" text={mineText}><strong>{m.group_delete_debts()}</strong></InfoRow>{/if}
			</ul>
		{/if}
		<TypeToConfirm
			action={m.group_delete()}
			task={remove}
			typing={shared ? { expected: group.name, label: m.group_delete_confirm({ name: group.name }), mismatch: m.group_delete_mismatch() } : undefined}
		/>
		{#if !group.archivedAt}<button class="link archive" onclick={archive}>{m.group_delete_archive()}</button>{/if}
	{/if}
</main>

<style>
	main {
		overflow-wrap: anywhere;
	}
	.archive {
		display: flex;
		margin: 1rem auto 0;
	}
</style>
