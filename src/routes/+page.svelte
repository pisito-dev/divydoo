<script lang="ts">
	import { resolve } from '$app/paths';
	import { computeBalances, spentIn } from '#lib/balances.ts';
	import AccountMenu from '#lib/components/AccountMenu.svelte';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import Avatar from '#lib/components/Avatar.svelte';
	import CategoryTile from '#lib/components/CategoryTile.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { db, isMe, watchGroups } from '#lib/data.ts';
	import { openKeyboard } from '#lib/focus.ts';
	import { groupLook } from '#lib/look.ts';
	import { formatMoney } from '#lib/money.ts';
	import Rich from '#lib/components/Rich.svelte';
	import { present } from '#lib/people.ts';
	import { m } from '#lib/paraglide/messages.js';

	const groups = watchGroups();
	const invites = db.cloud.invites;
	const user = db.cloud.currentUser;
	/** Lo que ha escrito alguien, sin lo que `Rich` entendería como negrita. */
	const plain = (text: string) => text.replaceAll('**', '');

	const cards = $derived(
		($groups ?? []).map(({ group, people, expenses, payments }) => {
			const me = people.find((p) => isMe(p, $user.email));
			const balance = me
				? (computeBalances(people.map((p) => p.id), expenses, payments).get(me.id) ?? 0)
				: 0;
			const spent = spentIn(expenses);
			const money = (n: number) => formatMoney(n, group.currency);
			let status = m.home_no_expenses();
			if (balance > 0) status = m.account_owed({ amount: money(balance) });
			else if (balance < 0) status = m.account_owes({ amount: money(-balance) });
			else if (spent) status = me ? m.home_settled() : m.home_spent({ amount: money(spent) });
			return { group, people, balance, status };
		})
	);
	const active = $derived(cards.filter((c) => !c.group.archivedAt));
	const archived = $derived(cards.filter((c) => c.group.archivedAt));
</script>

<main>
	<header>
		<a href={resolve('/')}><span class="logo"><Logo /></span><h1>Divydoo</h1></a>
		<AccountMenu />
	</header>

	{#each ($invites ?? []).filter((i) => i.invite && !i.accepted && !i.rejected) as invite (invite.id)}
		<section class="invite">
			<p><Rich text={m.home_invite({ inviter: plain(invite.invitedBy?.name ?? m.home_invite_someone()), group: plain(invite.realm?.name ?? m.home_invite_a_group()) })} /></p>
			<div class="actions end">
				<button
					onclick={async () => {
						const yes = await confirmAction({
							title: m.home_reject_title({ group: invite.realm?.name ?? m.home_invite_this_group() }),
							text: m.home_reject_text(),
							action: m.home_reject()
						});
						if (yes) await invite.reject();
					}}>{m.home_reject()}</button
				>
				<button class="primary" onclick={() => invite.accept()}>{m.home_join()}</button>
			</div>
		</section>
	{/each}

	{#if $groups}
		{#each active as { group, people, balance, status } (group.id)}
			<a class="card" href={resolve('/groups/[id]/[[tab=tab]]', { id: group.id })}>
				<span class="mark-tile"><CategoryTile category={groupLook(group)} /></span>
				<strong class="name">{group.name}</strong>
				<span class={['num', { plus: balance > 0, minus: balance < 0, muted: balance === 0 }]}>{status}</span>
				<span class="faces">
					{#each present(people).slice(0, 6) as person (person.id)}<Avatar {person} {people} small />{/each}
					{#if present(people).length > 6}<span class="small muted">{m.home_more_people({ count: present(people).length - 6 })}</span>{/if}
				</span>
			</a>
		{:else}
			<div class="empty">
				<div class="mark"><Logo /></div>
				{#if archived.length}
					<p><strong>{m.home_none_active()}</strong></p>
					<p class="muted">{m.home_none_active_text()}</p>
				{:else}
					<p><strong>{m.home_first()}</strong></p>
					<p class="muted">{m.home_first_text()}</p>
				{/if}
			</div>
		{/each}

		{#if active.length}
			<div class="list">
				<a class="row new" href={resolve('/groups/new')}>
					<span class="tile new"><Icon name="plus" /></span>
					<span class="grow">{m.group_create()}</span>
					<Icon name="chevron-right" />
				</a>
			</div>
		{/if}

		{#if archived.length}
			<details class="list archived">
				<summary class="row">
					<span class="tile"><Icon name="archive" /></span>
					<span class="grow">{m.home_archived({ count: archived.length })}</span>
					<span class="arrow muted"><Icon name="chevron-right" /></span>
				</summary>
				<ul>
					{#each archived as { group } (group.id)}
						<li><a class="row" href={resolve('/groups/[id]/[[tab=tab]]', { id: group.id })}><CategoryTile category={groupLook(group)} />{group.name}</a></li>
					{/each}
				</ul>
			</details>
		{/if}
	{/if}

	<!-- Lo de cada día es apuntar un gasto; crear un grupo, de vez en cuando. -->
	<div class="dock">
		{#if active.length}
			<a class="button primary" href={resolve('/expenses/new')} onclick={openKeyboard}>{m.expense_add()}</a>
		{:else}
			<a class="button primary" href={resolve('/groups/new')}>{m.group_create()}</a>
		{/if}
	</div>
</main>

<style>
	.archived {
		margin-top: 1.2rem;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin: 0.5rem 0 1.2rem;
	}
	header a {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		width: fit-content;
		border-radius: 12px;
		color: inherit;
		text-decoration: none;
	}
	.logo {
		width: 2.5rem;
	}
	.card {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0 0.8rem;
		margin-bottom: 0.75rem;
		padding: 1rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 18px;
		color: inherit;
		text-decoration: none;
	}
	.card > * {
		grid-column: 2;
	}
	.card > .mark-tile {
		grid-area: 1 / 1 / 3 / 2;
	}
	.name {
		font-size: 1.2rem;
		line-height: 1.15;
		overflow-wrap: anywhere;
	}
	.card .num {
		font-weight: 650;
	}
	.faces {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		margin-top: 0.5rem;
	}
	.invite {
		margin: 0 0 1rem;
		padding: 0.6rem 1rem 1rem;
		background: var(--surface);
		border: 2px solid var(--brand);
		border-radius: var(--radius);
	}
</style>
