<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { computeBalances, simplifyDebts, totalOf } from '#lib/balances.ts';
	import Balances from '#lib/components/Balances.svelte';
	import People from '#lib/components/People.svelte';
	import {
		addPayment,
		db,
		deleteGroup,
		isAdmin,
		setArchived,
		setDeleted,
		watchGroup
	} from '#lib/data.ts';
	import { formatMoney } from '#lib/money.ts';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));

	const user = db.cloud.currentUser;

	const group = $derived($data?.group);
	const admin = $derived(group ? isAdmin(group, $user.userId) : false);
	const people = $derived($data?.people ?? []);
	const expenses = $derived(($data?.expenses ?? []).filter((e) => !e.deletedAt));
	const payments = $derived(($data?.payments ?? []).filter((p) => !p.deletedAt));
	const balances = $derived(computeBalances(people.map((p) => p.id), expenses, payments));
	const debts = $derived(simplifyDebts(balances));
	const currency = $derived(group?.currency ?? 'EUR');
	const names = $derived(new Map(people.map((p) => [p.id, p.name])));
	const nameOf = (personId: string) => names.get(personId) ?? '¿?';

	const toEntries = (deleted: boolean) =>
		[
			...($data?.expenses ?? []).map((e) => ({
				kind: 'expenses' as const,
				id: e.id,
				date: e.date,
				createdAt: e.createdAt,
				deleted: Boolean(e.deletedAt),
				title: e.title || 'Gasto',
				detail: `Pagó ${nameOf(e.paidBy)}`,
				amount: totalOf(e.splits)
			})),
			...($data?.payments ?? []).map((p) => ({
				kind: 'payments' as const,
				id: p.id,
				date: p.date,
				createdAt: p.createdAt,
				deleted: Boolean(p.deletedAt),
				title: `${nameOf(p.from)} pagó a ${nameOf(p.to)}`,
				detail: 'Deuda saldada',
				amount: p.amount
			}))
		]
			.filter((entry) => entry.deleted === deleted)
			.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

	const entries = $derived(toEntries(false));
	const deleted = $derived(toEntries(true));
	const day = (date: string) =>
		new Date(`${date}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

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
			...entries.map((e) => `${e.date}  ${e.title}: ${formatMoney(e.amount, currency)} (${e.detail})`),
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
		<p class="muted">
			{formatMoney(expenses.reduce((sum, e) => sum + totalOf(e.splits), 0), currency)} gastados
			{group.archivedAt ? '· Archivado' : ''}
		</p>

		<h2>Saldos</h2>
		<Balances {people} {balances} {currency} me={$user.email} />

		<h2>Para quedar en paz</h2>
		{#if debts.length}
			<ul class="list">
				{#each debts as debt (debt.from + debt.to)}
					<li class="row">
						<span class="grow">
							{nameOf(debt.from)} paga <strong class="num">{formatMoney(debt.amount, currency)}</strong> a {nameOf(debt.to)}
						</span>
						<button onclick={() => addPayment(group, debt.from, debt.to, debt.amount)}>Pagado</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p>{expenses.length ? 'Estáis en paz. Nadie debe nada.' : 'Cuando apuntes gastos, aquí verás quién paga a quién.'}</p>
		{/if}

		{#if entries.length}
			<h2>Movimientos</h2>
			<ul class="list">
				{#each entries as entry (entry.id)}
					<li>
						{#if entry.kind === 'expenses'}
							<a class="row" href={resolve('/g/[id]/gasto/[expenseId]', { id, expenseId: entry.id })}>
								<span class="grow"><strong>{entry.title}</strong><br /><span class="small muted">{entry.detail} · {day(entry.date)}</span></span>
								<span class="num">{formatMoney(entry.amount, currency)}</span>
							</a>
						{:else}
							<div class="row">
								<span class="grow">{entry.title}<br /><span class="small muted">{entry.detail} · {day(entry.date)}</span></span>
								<span class="num">{formatMoney(entry.amount, currency)}</span>
								<button class="link small" onclick={() => setDeleted('payments', entry.id, true)}>Borrar</button>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if deleted.length}
			<details>
				<summary>Borrados ({deleted.length})</summary>
				<ul class="list">
					{#each deleted as entry (entry.id)}
						<li class="row">
							<span class="grow">{entry.title}</span>
							<span class="num">{formatMoney(entry.amount, currency)}</span>
							<button class="link" onclick={() => setDeleted(entry.kind, entry.id, false)}>Recuperar</button>
						</li>
					{/each}
				</ul>
			</details>
		{/if}

		<People {group} {people} {admin} />

		<div class="actions foot">
			<button onclick={share}>Compartir resumen</button>
			<button onclick={() => setArchived(group, !group.archivedAt)}>{group.archivedAt ? 'Desarchivar' : 'Archivar'}</button>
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

		<div class="dock"><a class="button primary" href={resolve('/g/[id]/nuevo', { id })}>Añadir gasto</a></div>
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.6rem;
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
	.foot,
	details {
		margin-top: 1.2rem;
	}
</style>
