<!-- Quién paga y cómo se reparte. Va plegado, con un resumen: lo habitual es pagar tú y a partes iguales. -->
<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import { formatMoney, toInput } from '#lib/money.ts';
	import type { SplitDraft } from '#lib/split-draft.svelte.ts';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		split: SplitDraft;
		people: Person[];
		/** Tu id en el grupo. */
		me?: string;
		amount: number | null;
		currency: string;
		error: string;
		/** Si se enseñan ya los errores. */
		tried: boolean;
		paidBy: string;
		open: boolean;
	}
	let { split, people, me, amount, currency, error, tried, paidBy = $bindable(), open = $bindable() }: Props = $props();

	const money = (value: number) => formatMoney(value, currency);
	const modes = [
		['equal', 'Iguales'],
		['shares', 'Por partes'],
		['exact', 'Exacto']
	] as const;

	const payerText = $derived(paidBy === me ? 'Pagas tú' : `Paga ${people.find((p) => p.id === paidBy)?.name ?? '¿?'}`);
	const splitText = $derived.by(() => {
		if (split.mode === 'exact') return 'Cada uno lo suyo';
		if (split.mode === 'shares') return 'Por partes';
		const inside = people.filter((p) => split.included[p.id]);
		if (!inside.length) return 'Falta elegir entre quién';
		if (inside.length === 1) return inside[0].id === me ? 'Solo para ti' : `Solo para ${inside[0].name}`;
		if (inside.length === people.length) return people.length === 2 ? 'A medias' : `Entre los ${people.length}`;
		if (inside.length > 3) return `Entre ${inside.length} de ${people.length}`;
		return `Entre ${new Intl.ListFormat('es').format(inside.map((p) => (p.id === me ? 'tú' : p.name)))}`;
	});
</script>

{#snippet equal({ id, name }: Person)}
	<label class="row">
		<input
			id="split-{id}"
			type="checkbox"
			aria-describedby="split-error"
			bind:checked={() => split.included[id], (value) => split.include(id, value)}
		/>
		<span class="grow">{name}</span>
		{#if amount}<span class="num muted">{money(split.equalSplits[id] ?? 0)}</span>{/if}
	</label>
{/snippet}

{#snippet shares({ id, name }: Person)}
	<div class="row">
		<span class="grow">
			{name}
			{#if amount}<br /><span class="num small muted">{money(split.shareSplits[id] ?? 0)}</span>{/if}
		</span>
		<div class="stepper" role="group" aria-label="Partes de {name}">
			<button
				type="button"
				aria-label="Quitar una parte a {name}"
				disabled={!split.shares[id]}
				onclick={() => split.addShares(id, -1)}>−</button
			>
			<output class="num">{split.shares[id]}</output>
			<button
				type="button"
				id="split-{id}"
				aria-describedby="split-error"
				aria-label="Sumar una parte a {name}"
				disabled={split.shares[id] >= 99}
				onclick={() => split.addShares(id, 1)}>+</button
			>
		</div>
	</div>
{/snippet}

{#snippet exact({ id, name }: Person)}
	{const bad = $derived(tried && split.badPart === id)}
	<div class="row">
		<label class="grow" for="part-{id}">{name}</label>
		<input
			id="part-{id}"
			class="part num"
			inputmode="decimal"
			autocomplete="off"
			placeholder={toInput(0, currency)}
			aria-invalid={bad || Boolean(error)}
			aria-describedby="split-error part-{id}-error"
			onfocus={(event) => event.currentTarget.select()}
			bind:value={
				() => split.exact[id] ?? (split.rest[id] ? toInput(split.rest[id], currency) : ''), (text) => split.write(id, text)
			}
		/>
	</div>
	{#if bad}
		<div class="part-error">
			<FieldError id="part-{id}-error" text="Este importe no se entiende. Prueba con 12,50." />
		</div>
	{/if}
{/snippet}

<div class="field" role="group" aria-labelledby="split-caption">
	<span id="split-caption" class="caption">Pago y reparto</span>
	<details class="list" bind:open>
		<summary class="row">
			<span class="grow">{payerText}<br /><span class="small muted">{splitText}</span></span>
			<span class="arrow muted"><Icon name="chevron-right" /></span>
		</summary>
		<div class="more">
			<div class="field">
				<label for="payer">Paga</label>
				<select id="payer" bind:value={paidBy}>
					{#each people as person (person.id)}
						<option value={person.id}>{person.name}{person.id === me ? ' (tú)' : ''}</option>
					{/each}
				</select>
			</div>

			<fieldset>
				<legend>Se reparte</legend>
				<div class="segmented">
					{#each modes as [value, label] (value)}
						<label>
							<input type="radio" name="split-mode" {value} checked={split.mode === value} onchange={() => split.choose(value)} />{label}
						</label>
					{/each}
				</div>
				<ul class="list">
					{#each people as person (person.id)}
						<li>{@render { equal, shares, exact }[split.mode](person)}</li>
					{/each}
				</ul>
				{#if split.mode === 'shares'}
					<p class="small muted under">Si alguien viene en pareja, cuenta como 2. Con 0, no participa.</p>
				{/if}
				{#if split.mode === 'exact' && amount && split.remaining !== 0 && !error}
					<p class="small muted under">{split.remaining > 0 ? 'Faltan' : 'Sobran'} {money(Math.abs(split.remaining))}</p>
				{/if}
				<div class="split-error"><FieldError id="split-error" text={error} /></div>
			</fieldset>
		</div>
	</details>
</div>

<style>
	summary {
		padding-inline: 0.9rem; /* a la altura de lo escrito en los campos */
		font-weight: 400;
		line-height: 1.3;
	}
	.more {
		display: grid;
		gap: 1.2rem;
		padding: 0.9rem 0.9rem 1rem;
		border-top: 1px solid var(--line);
	}
	.segmented {
		margin: 0.4rem 0 0.8rem;
	}
	li .row {
		font-weight: 500;
	}
	.split-error {
		margin-top: 0.5rem;
	}
	.part-error {
		padding-bottom: 0.7rem;
		text-align: right;
	}
	.stepper {
		display: flex;
		align-items: center;
		gap: 0.2rem;
	}
	.stepper button {
		width: 2.75rem;
		min-height: 2.75rem;
		padding: 0;
		border-radius: 50%;
		background: var(--tint);
		border: 0;
		color: var(--brand);
		font-size: 1.3rem;
	}
	.stepper button:disabled {
		opacity: 0.4;
	}
	output {
		min-width: 1.8rem;
		text-align: center;
		font-weight: 700;
	}
	.list input.part {
		width: 7.5rem;
		text-align: right;
	}
</style>
