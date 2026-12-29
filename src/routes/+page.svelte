<script lang="ts">
	import { resolve } from '$app/paths';
	import { computeBalances, totalOf } from '#lib/balances.ts';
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
	import { present } from '#lib/people.ts';

	const groups = watchGroups();
	const invites = db.cloud.invites;
	const user = db.cloud.currentUser;

	const cards = $derived(
		($groups ?? []).map(({ group, people, expenses, payments }) => {
			const me = people.find((p) => isMe(p, $user.email));
			const balance = me
				? (computeBalances(people.map((p) => p.id), expenses, payments).get(me.id) ?? 0)
				: 0;
			const spent = expenses.reduce((sum, e) => sum + totalOf(e.splits), 0);
			const money = (n: number) => formatMoney(n, group.currency);
			let status = 'Sin gastos todavía';
			if (balance > 0) status = `Te deben ${money(balance)}`;
			else if (balance < 0) status = `Debes ${money(-balance)}`;
			else if (spent) status = me ? 'Estás en paz' : `${money(spent)} gastados`;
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
			<p><strong>{invite.invitedBy?.name ?? 'Alguien'}</strong> te invita a <strong>{invite.realm?.name ?? 'un grupo'}</strong></p>
			<div class="actions end">
				<button
					onclick={async () => {
						const yes = await confirmAction({
							title: `¿Rechazar la invitación a ${invite.realm?.name ?? 'este grupo'}?`,
							text: 'Para entrar más adelante, tendrán que invitarte otra vez.',
							action: 'Rechazar'
						});
						if (yes) await invite.reject();
					}}>Rechazar</button
				>
				<button class="primary" onclick={() => invite.accept()}>Unirme</button>
			</div>
		</section>
	{/each}

	{#if $groups}
		{#each active as { group, people, balance, status } (group.id)}
			<a class="card" href={resolve('/g/[id]', { id: group.id })}>
				<span class="mark-tile"><CategoryTile category={groupLook(group)} /></span>
				<strong class="name">{group.name}</strong>
				<span class={['num', { plus: balance > 0, minus: balance < 0, muted: balance === 0 }]}>{status}</span>
				<span class="faces">
					{#each present(people).slice(0, 6) as person (person.id)}<Avatar {person} {people} small />{/each}
					{#if present(people).length > 6}<span class="small muted">y {present(people).length - 6} más</span>{/if}
				</span>
			</a>
		{:else}
			<div class="empty">
				<div class="mark"><Logo /></div>
				{#if archived.length}
					<p><strong>No tienes grupos activos</strong></p>
					<p class="muted">Crea uno nuevo o recupera uno de los archivados.</p>
				{:else}
					<p><strong>Crea tu primer grupo</strong></p>
					<p class="muted">Apuntad quién paga qué y olvidaos de hacer cuentas.</p>
				{/if}
			</div>
		{/each}

		{#if active.length}
			<div class="list">
				<a class="row new" href={resolve('/grupo-nuevo')}>
					<span class="tile new"><Icon name="plus" /></span>
					<span class="grow">Crear grupo</span>
					<Icon name="chevron-right" />
				</a>
			</div>
		{/if}

		{#if archived.length}
			<details class="list archived">
				<summary class="row">
					<span class="tile"><Icon name="archive" /></span>
					<span class="grow">Archivados ({archived.length})</span>
					<span class="arrow muted"><Icon name="chevron-right" /></span>
				</summary>
				<ul>
					{#each archived as { group } (group.id)}
						<li><a class="row" href={resolve('/g/[id]', { id: group.id })}><CategoryTile category={groupLook(group)} />{group.name}</a></li>
					{/each}
				</ul>
			</details>
		{/if}
	{/if}

	<!-- Lo de cada día es apuntar un gasto; crear un grupo, de vez en cuando. -->
	<div class="dock">
		{#if active.length}
			<a class="button primary" href={resolve('/nuevo')} onclick={openKeyboard}>Añadir gasto</a>
		{:else}
			<a class="button primary" href={resolve('/grupo-nuevo')}>Crear grupo</a>
		{/if}
	</div>
</main>

<style>
	.archived {
		margin-top: 1.2rem;
	}
	.archived ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.archived li {
		border-top: 1px solid var(--line);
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
