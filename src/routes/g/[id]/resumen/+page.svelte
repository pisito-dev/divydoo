<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { categoryNames, learn } from '#lib/category.ts';
	import Avatar from '#lib/components/Avatar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { db, isMe, watchGroup } from '#lib/data.ts';
	import { formatMoney } from '#lib/money.ts';
	import { summarize } from '#lib/summary.ts';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
	let month = $state('');

	const people = $derived($data?.people ?? []);
	const expenses = $derived(($data?.expenses ?? []).filter((e) => !e.deletedAt));
	const months = $derived([...new Set(expenses.map((e) => e.date.slice(0, 7)))].sort().reverse());
	const summary = $derived(
		summarize(people.map((p) => p.id), expenses.filter((e) => e.date.startsWith(month)), learn(expenses))
	);
	const money = (amount: number) => formatMoney(amount, $data?.group?.currency ?? 'EUR');
	const percent = (amount: number) =>
		(amount / summary.total).toLocaleString('es-ES', { style: 'percent', maximumFractionDigits: 0 });
	const monthName = (value: string) => {
		const text = new Date(`${value}-15T12:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
		return text[0].toUpperCase() + text.slice(1);
	};
</script>

<main>
	<a href={resolve('/g/[id]', { id })}>Volver al grupo</a>
	<h1>Resumen</h1>
	{#if $data && !expenses.length}
		<p>Cuando haya gastos, aquí verás en qué se va el dinero.</p>
	{:else if $data}
		{#if months.length > 1}
			<div class="field period">
				<label for="month">Periodo</label>
				<select id="month" bind:value={month}>
					<option value="">Desde el principio</option>
					{#each months as value (value)}<option {value}>{monthName(value)}</option>{/each}
				</select>
			</div>
		{/if}
		<p class="total num">{money(summary.total)}</p>

		<h2>En qué</h2>
		<ul class="list">
			{#each summary.categories as [category, amount] (category)}
				<li class="line">
					<span class="tile"><Icon name={category} /></span>
					<span class="grow">{categoryNames[category]} <span class="small muted">{percent(amount)}</span></span>
					<strong class="num">{money(amount)}</strong>
					<span class="track" aria-hidden="true">
						<span style:width="{(amount / summary.categories[0][1]) * 100}%"></span>
					</span>
				</li>
			{/each}
		</ul>

		<h2>Quién</h2>
		<ul class="list">
			{#each people as person (person.id)}
				{const row = $derived(summary.people.get(person.id) ?? { paid: 0, share: 0 })}
				<li class="row">
					<Avatar {person} {people} />
					<span class="grow">{person.name}{isMe(person, $user.email) ? ' (tú)' : ''}</span>
					<span class="amounts num">
						<span class="small muted">Ha puesto</span><strong>{money(row.paid)}</strong>
						<span class="small muted">Le toca</span><span>{money(row.share)}</span>
					</span>
				</li>
			{/each}
		</ul>
		<p class="small muted">Solo cuenta los gastos, no los pagos entre vosotros.</p>
	{/if}
</main>

<style>
	h1 {
		margin-top: 0.6rem;
	}
	.period {
		margin-top: 1rem;
	}
	.total {
		margin: 1rem 0 0;
		font-size: 2.6rem;
		line-height: 1.1;
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	.line {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.3rem 0.75rem;
		padding: 0.7rem 1rem 0.8rem;
	}
	.tile {
		grid-row: span 2;
		display: grid;
		place-items: center;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 12px;
		background: var(--tint);
		color: var(--brand);
	}
	.track {
		grid-column: 2 / -1;
		height: 0.5rem;
		border-radius: 99px;
		background: var(--tint);
	}
	.track span {
		display: block;
		height: 100%;
		min-width: 0.5rem;
		border-radius: 99px;
		background: var(--brand);
	}
	.amounts {
		display: grid;
		grid-template-columns: auto auto;
		align-items: baseline;
		gap: 0 0.6rem;
		text-align: right;
	}
</style>
