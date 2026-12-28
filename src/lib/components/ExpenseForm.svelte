<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { splitEvenly, totalOf } from '#lib/balances.ts';
	import { db, isMe, today, type ExpenseInput } from '#lib/data.ts';
	import { categoryOf } from '#lib/category.ts';
	import { dayLabel } from '#lib/dates.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { formatMoney, parseMoney, toInput } from '#lib/money.ts';
	import Icon from './Icon.svelte';

	interface Props {
		group: Group;
		people: Person[];
		/** Id del gasto: decide a quién le toca el céntimo que sobra. */
		id: string;
		expense?: Expense;
		onsave: (input: ExpenseInput) => Promise<unknown>;
	}
	let { group, people, id, expense, onsave }: Props = $props();

	const currency = untrack(() => group.currency);
	// El formulario parte del gasto guardado y no se pisa si llega una sincronización mientras editas.
	const initial = untrack(() => expense);
	const lastPayer = untrack(() => localStorage.getItem(`payer:${group.id}`));
	// Quien apunta suele ser quien paga. Si no sabemos quién es, el último que pagó.
	const me = untrack(() => people.find((p) => isMe(p, db.cloud.currentUser.value.email))?.id);

	let title = $state(initial?.title ?? '');
	let amountText = $state(initial ? toInput(totalOf(initial.splits), currency) : '');
	let date = $state(initial?.date ?? today());
	let paidBy = $state(
		untrack(() => initial?.paidBy ?? me ?? people.find((p) => p.id === lastPayer)?.id ?? people[0]?.id ?? '')
	);
	let mode = $state<'equal' | 'exact'>(initial?.splitMode ?? 'equal');
	let included = $state<Record<string, boolean>>(
		untrack(() => Object.fromEntries(people.map((p) => [p.id, initial ? p.id in initial.splits : true])))
	);
	let exact = $state<Record<string, string>>(
		initial?.splitMode === 'exact'
			? Object.fromEntries(Object.entries(initial.splits).map(([k, v]) => [k, toInput(v, currency)]))
			: {}
	);
	let error = $state('');
	let saving = $state(false);
	// Lo habitual va plegado: pagas tú, hoy y a partes iguales entre todos.
	let open = $state(
		untrack(() => Boolean(initial && (initial.splitMode === 'exact' || Object.keys(initial.splits).length < people.length)))
	);
	let amountInput: HTMLInputElement | undefined;
	onMount(() => {
		if (!initial) amountInput?.focus();
	});

	const summary = $derived.by(() => {
		const payer = people.find((p) => p.id === paidBy);
		const day = dayLabel(date || today());
		const inside = people.filter((p) => included[p.id]);
		const names = new Intl.ListFormat('es').format(inside.map((p) => (p.id === me ? 'tú' : p.name)));
		return [
			paidBy === me ? 'Pagas tú' : `Paga ${payer?.name ?? '¿?'}`,
			day === 'Hoy' || day === 'Ayer' ? day.toLowerCase() : day,
			mode === 'exact'
				? 'con importes exactos'
				: inside.length === people.length
					? 'a partes iguales entre todos'
					: `a partes iguales: ${names || 'nadie'}`
		].join(', ');
	});

	const amount = $derived(parseMoney(amountText, currency));
	const parts = $derived(
		Object.fromEntries(
			people.map((p) => [p.id, exact[p.id]?.trim() ? parseMoney(exact[p.id], currency) : 0])
		)
	);
	const equalSplits = $derived(
		splitEvenly(amount ?? 0, people.filter((p) => included[p.id]).map((p) => p.id), id)
	);
	const remaining = $derived(
		(amount ?? 0) - Object.values(parts).reduce<number>((sum, part) => sum + (part ?? 0), 0)
	);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = '';
		if (!amount) {
			amountInput?.focus();
			return (error = 'Escribe un importe, por ejemplo 12,50.');
		}
		let splits = equalSplits;
		if (mode === 'exact') {
			open = open || remaining !== 0;
			if (Object.values(parts).some((part) => part === null))
				return (error = 'Hay una parte con un importe que no se entiende.');
			if (remaining !== 0) return (error = 'Las partes tienen que sumar el total.');
			splits = Object.fromEntries(
				Object.entries(parts).filter((entry): entry is [string, number] => Boolean(entry[1]))
			);
		}
		if (Object.keys(splits).length === 0) {
			open = true;
			return (error = 'Elige al menos a una persona.');
		}
		saving = true;
		try {
			localStorage.setItem(`payer:${group.id}`, paidBy);
		} catch {
			// Solo es una comodidad: si falla, no pasa nada.
		}
		try {
			await onsave({ title: title.trim(), paidBy, date, splitMode: mode, splits });
		} catch (cause) {
			error = `No se ha guardado: ${cause instanceof Error ? cause.message : cause}`;
			saving = false;
		}
	}
</script>

<form onsubmit={submit} novalidate>
	<div class="field">
		<label for="amount">Importe ({currency})</label>
		<input id="amount" class="amount num" bind:this={amountInput} inputmode="decimal" autocomplete="off" placeholder="0,00" bind:value={amountText} />
	</div>
	<div class="field">
		<label for="title">Concepto</label>
		<div class="titled">
			<span class="icon"><Icon name={categoryOf(title)} /></span>
			<input id="title" autocomplete="off" placeholder="Cena, compra, regalo…" bind:value={title} />
		</div>
	</div>
	<details bind:open>
		<summary>
			<span class="grow">{summary}</span>
			<span class="change">{open ? 'Plegar' : 'Cambiar'}</span>
		</summary>
		<div class="more">
			<div class="pair">
				<div class="field">
					<label for="payer">Lo pagó</label>
					<select id="payer" bind:value={paidBy}>
						{#each people as person (person.id)}<option value={person.id}>{person.name}</option>{/each}
					</select>
				</div>
				<div class="field">
					<label for="date">Fecha</label>
					<input id="date" type="date" required bind:value={date} />
				</div>
			</div>
		
			<fieldset>
				<legend>Reparto</legend>
				<div class="modes">
					<label><input type="radio" value="equal" bind:group={mode} /> A partes iguales</label>
					<label><input type="radio" value="exact" bind:group={mode} /> Importes exactos</label>
				</div>
				<ul class="list">
					{#each people as person (person.id)}
						<li>
							{#if mode === 'equal'}
								<label class="row">
									<input type="checkbox" bind:checked={included[person.id]} />
									<span class="grow">{person.name}</span>
									<span class="num muted">{formatMoney(equalSplits[person.id] ?? 0, currency)}</span>
								</label>
							{:else}
								<div class="row">
									<label class="grow" for="part-{person.id}">{person.name}</label>
									<input id="part-{person.id}" class="part num" inputmode="decimal" autocomplete="off" placeholder="0,00" bind:value={exact[person.id]} />
								</div>
							{/if}
						</li>
					{/each}
				</ul>
				{#if mode === 'exact' && amount && remaining !== 0}
					<p class="small muted">
						{remaining > 0 ? 'Faltan' : 'Sobran'}
						{formatMoney(Math.abs(remaining), currency)}
					</p>
				{/if}
			</fieldset>
		</div>
	</details>

	{#if error}<p class="error" role="alert">{error}</p>{/if}
	<button class="primary wide" disabled={saving}>Guardar gasto</button>
</form>

<style>
	.amount {
		font-size: 1.8rem;
		font-weight: 700;
	}
	.titled {
		position: relative;
	}
	.titled input {
		padding-left: 3rem;
	}
	.icon {
		position: absolute;
		inset: 0 auto 0 0.9rem;
		display: grid;
		place-items: center;
		color: var(--brand);
	}
	details {
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	summary {
		gap: 0.75rem;
		padding: 0.7rem 0.9rem;
		color: var(--ink);
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.change {
		color: var(--brand);
		font-weight: 650;
	}
	.more {
		display: grid;
		gap: 1.2rem;
		padding: 0.4rem 0.9rem 1rem;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
	.pair > * {
		min-width: 0;
	}
	.modes {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.25rem;
		margin: 0.3rem 0 0.6rem;
	}
	.modes label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		font-weight: 500;
	}
	.row {
		font-weight: 500;
	}
	.list input.part {
		width: 7.5rem;
		text-align: right;
	}
</style>
