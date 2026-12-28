<script lang="ts">
	import { resolve } from '$app/paths';
	import { computeBalances, totalOf } from '#lib/balances.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import Avatar from '#lib/components/Avatar.svelte';
	import CategoryTile from '#lib/components/CategoryTile.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import { db, isMe, syncEnabled, watchGroups } from '#lib/data.ts';
	import { groupLook } from '#lib/look.ts';
	import { formatMoney } from '#lib/money.ts';
	import { present } from '#lib/people.ts';
	import { theme, themes } from '#lib/theme.svelte.ts';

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

	const installed =
		matchMedia('(display-mode: standalone)').matches ||
		('standalone' in navigator && navigator.standalone === true);
</script>

<main>
	<header><span class="logo"><Logo /></span><h1>Divydoo</h1></header>

	{#each ($invites ?? []).filter((i) => i.invite && !i.accepted && !i.rejected) as invite (invite.id)}
		<section class="invite">
			<p><strong>{invite.invitedBy?.name ?? 'Alguien'}</strong> te invita a <strong>{invite.realm?.name ?? 'un grupo'}</strong></p>
			<div class="actions">
				<button class="primary" onclick={() => invite.accept()}>Unirme</button>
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

	<footer class="small muted">
		<fieldset>
			<legend>Tema</legend>
			<div class="themes">
				{#each themes as [value, label] (value)}
					<label><input type="radio" name="theme" {value} bind:group={theme.current} />{label}</label>
				{/each}
			</div>
		</fieldset>
		{#if !installed}
			<p>Añádela a la pantalla de inicio para usarla sin conexión y que el navegador no limpie los datos.</p>
		{/if}
		{#if syncEnabled && $user?.isLoggedIn}
			<p>
				{$user.email}
				<button class="link small" onclick={() => db.cloud.logout()}>Cerrar sesión</button>
			</p>
		{/if}
	</footer>
	<div class="dock"><a class="button primary" href={resolve('/grupo-nuevo')}>Crear grupo</a></div>
</main>

<style>
	.archived {
		margin-top: 1.2rem;
	}
	.archived summary {
		color: var(--ink);
		list-style: none;
	}
	.archived summary::-webkit-details-marker {
		display: none;
	}
	.archived ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.archived li {
		border-top: 1px solid var(--line);
	}
	/* Apunta hacia abajo cuando hay algo que abrir y hacia arriba cuando ya lo está. */
	.arrow {
		transform: rotate(90deg);
	}
	[open] .arrow {
		transform: rotate(-90deg);
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin: 0.5rem 0 1.2rem;
	}
	.logo {
		width: 2.5rem;
	}
	.card {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.15rem 0.8rem;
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
		align-self: center;
	}
	.name {
		font-size: 1.2rem;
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
	footer {
		margin-top: 2.5rem;
	}
	.themes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.25rem;
		margin: 0.4rem 0 1rem;
		padding: 0.25rem;
		border-radius: var(--radius);
		background: var(--tint);
	}
	.themes label {
		position: relative;
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		border-radius: 11px;
		color: var(--ink);
		cursor: pointer;
	}
	.themes input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}
	.themes label:has(:checked) {
		background: light-dark(#ffffff, #5a49b5);
		color: light-dark(#5b36d6, #ffffff);
	}
	.themes label:has(:focus-visible) {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
	}
</style>
