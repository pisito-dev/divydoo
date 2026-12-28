<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { computeBalances, simplifyDebts, totalOf } from '#lib/balances.ts';
	import Balances from '#lib/components/Balances.svelte';
	import GroupHero from '#lib/components/GroupHero.svelte';
	import Movements from '#lib/components/Movements.svelte';
	import People from '#lib/components/People.svelte';
	import { db, deleteGroup, isAdmin, isMe, setArchived, watchGroup } from '#lib/data.ts';
	import { formatMoney } from '#lib/money.ts';

	const tabs = [
		['gastos', 'Gastos'],
		['saldos', 'Saldos'],
		['ajustes', 'Ajustes']
	] as const;

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
	const tab = $derived(tabs.find(([key]) => key === page.url.searchParams.get('ver'))?.[0] ?? 'gastos');

	const group = $derived($data?.group);
	const admin = $derived(group ? isAdmin(group, $user.userId) : false);
	const people = $derived($data?.people ?? []);
	const me = $derived(people.find((p) => isMe(p, $user.email)));
	const expenses = $derived(($data?.expenses ?? []).filter((e) => !e.deletedAt));
	const payments = $derived(($data?.payments ?? []).filter((p) => !p.deletedAt));
	const balances = $derived(computeBalances(people.map((p) => p.id), expenses, payments));
	const debts = $derived(simplifyDebts(balances));
	const spent = $derived(expenses.reduce((sum, e) => sum + totalOf(e.splits), 0));
	const currency = $derived(group?.currency ?? 'EUR');
	const names = $derived(new Map(people.map((p) => [p.id, p.name])));
	const nameOf = (personId: string) => names.get(personId) ?? '¿?';

	let message = $state('');
	let confirming = $state(false);

	async function remove() {
		try {
			await deleteGroup(id);
			await goto(resolve('/'), { replaceState: true });
		} catch (cause) {
			message = `No se ha podido eliminar: ${cause instanceof Error ? cause.message : cause}`;
		}
	}

	/** Salvavidas: una copia legible para mandarla por el chat. */
	async function share() {
		if (!group) return;
		const text = [
			group.name,
			'',
			...expenses
				.toSorted((a, b) => a.date.localeCompare(b.date))
				.map((e) => `${e.date}  ${e.title || 'Gasto'}: ${formatMoney(totalOf(e.splits), currency)} (pagó ${nameOf(e.paidBy)})`),
			...payments.map((p) => `${p.date}  ${nameOf(p.from)} pagó ${formatMoney(p.amount, currency)} a ${nameOf(p.to)}`),
			'',
			...(debts.length
				? debts.map((d) => `${nameOf(d.from)} debe ${formatMoney(d.amount, currency)} a ${nameOf(d.to)}`)
				: ['Estáis en paz'])
		].join('\n');
		message = '';
		try {
			if (navigator.share) await navigator.share({ title: group.name, text });
			else {
				await navigator.clipboard.writeText(text);
				message = 'Resumen copiado.';
			}
		} catch (cause) {
			if (!(cause instanceof Error && cause.name === 'AbortError')) message = 'No se ha podido compartir.';
		}
	}
</script>

<main>
	<a href={resolve('/')}>Grupos</a>
	{#if $data && !group}
		<h1>No encuentro este grupo</h1>
		<p>Puede que aún no se haya sincronizado en este móvil o que te falte aceptar la invitación.</p>
	{:else if group}
		<h1>{group.name}</h1>
		{#if group.archivedAt}<p class="muted">Archivado</p>{/if}

		<nav aria-label="Secciones del grupo">
			{#each tabs as [key, label] (key)}
				<a
					href="{resolve('/g/[id]', { id })}?ver={key}"
					aria-current={tab === key ? 'page' : undefined}
					data-sveltekit-replacestate
					data-sveltekit-noscroll>{label}</a
				>
			{/each}
		</nav>

		{#if tab === 'gastos'}
			{#if spent}
				<GroupHero summaryUrl={resolve('/g/[id]/resumen', { id })} {me} balance={me ? (balances.get(me.id) ?? 0) : 0} {debts} {spent} {currency} {nameOf} />
			{/if}
			<Movements {group} expenses={$data?.expenses ?? []} payments={$data?.payments ?? []} {me} {nameOf} />
		{:else if tab === 'saldos'}
			<Balances {group} {people} {balances} {debts} {me} />
		{:else}
			<People {group} {people} {admin} />

			<h2>Grupo</h2>
			<div class="actions">
				<button onclick={share}>Compartir resumen</button>
				{#if admin}
					<button onclick={() => setArchived(group, !group.archivedAt)}>{group.archivedAt ? 'Desarchivar' : 'Archivar'}</button>
				{/if}
				{#if admin && !confirming}
					<button class="error" onclick={() => (confirming = true)}>Eliminar grupo</button>
				{/if}
			</div>
			{#if confirming}
				<section class="confirm" aria-labelledby="confirm">
					<h2 id="confirm">¿Eliminar {group.name}?</h2>
					<p>
						Se borrará para todas las personas del grupo, con todos sus movimientos. No se puede deshacer.
						{debts.length ? 'Todavía hay deudas sin saldar.' : ''}
					</p>
					<div class="actions">
						<button class="error" onclick={remove}>Eliminar para siempre</button>
						<button onclick={() => (confirming = false)}>Cancelar</button>
					</div>
				</section>
			{/if}
			<p role="status">{message}</p>
		{/if}

		{#if tab !== 'ajustes'}
			<div class="dock"><a class="button primary" href={resolve('/g/[id]/nuevo', { id })}>Añadir gasto</a></div>
		{/if}
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.6rem;
	}
	nav {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.25rem;
		margin-top: 1rem;
		padding: 0.25rem;
		border-radius: var(--radius);
		background: var(--tint);
	}
	nav a {
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		border-radius: 11px;
		color: var(--ink);
		text-decoration: none;
	}
	nav a[aria-current] {
		background: light-dark(#ffffff, #5a49b5);
		color: light-dark(#5b36d6, #ffffff);
	}
	.confirm {
		margin-top: 1rem;
		padding: 1rem;
		background: var(--surface);
		border: 2px solid var(--minus);
		border-radius: var(--radius);
	}
	.confirm h2 {
		margin: 0;
	}
</style>
