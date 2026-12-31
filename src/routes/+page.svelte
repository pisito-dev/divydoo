<script lang="ts">
	import { resolve } from '$app/paths';
	import AccountLink from '#lib/components/AccountLink.svelte';
	import Arrow from '#lib/components/Arrow.svelte';
	import CategoryTile from '#lib/components/CategoryTile.svelte';
	import GroupCard from '#lib/components/GroupCard.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import InviteNotice from '#lib/components/InviteNotice.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import StickyBar from '#lib/components/StickyBar.svelte';
	import { db, watchGroups } from '#lib/data.ts';
	import { openKeyboard } from '#lib/focus.ts';
	import { groupLook } from '#lib/look.ts';
	import { m } from '#lib/paraglide/messages.js';

	const groups = watchGroups();
	const invites = db.cloud.invites;
	const user = db.cloud.currentUser;

	const active = $derived(($groups ?? []).filter((g) => !g.group.archivedAt));
	const archived = $derived(($groups ?? []).filter((g) => g.group.archivedAt));
</script>

<main>
	<header>
		<a href={resolve('/')}><span class="logo"><Logo /></span><h1>Divydoo</h1></a>
		<AccountLink />
	</header>
	<StickyBar title="Divydoo">
		{#snippet mark()}<span class="mini"><Logo /></span>{/snippet}
		{#snippet action()}<AccountLink />{/snippet}
	</StickyBar>

	{#each ($invites ?? []).filter((i) => i.invite && !i.accepted && !i.rejected) as invite (invite.id)}
		<InviteNotice {invite} />
	{/each}

	{#if $groups}
		{#each active as entry (entry.group.id)}
			<GroupCard {...entry} email={$user.email} />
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
					<Arrow />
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
	.mini {
		flex: none;
		width: 1.9rem;
	}
	/* Con la letra o el zoom muy grandes (app.css). */
	@media (max-width: 19.5em) {
		.logo {
			display: none;
		}
		h1 {
			font-size: 1.35rem;
		}
	}
</style>
