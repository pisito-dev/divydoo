<!-- Quién paga y cómo se reparte. Va plegado, con un resumen: lo habitual es pagar tú y a partes iguales. -->
<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import { listOf } from '#lib/locale.svelte.ts';
	import { formatMoney, toInput } from '#lib/money.ts';
	import type { SplitDraft } from '#lib/split-draft.svelte.ts';
	import { m } from '#lib/paraglide/messages.js';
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
		['equal', m.split_equal()],
		['shares', m.split_shares()],
		['exact', m.split_exact()]
	] as const;

	const payerText = $derived(paidBy === me ? m.split_you_pay() : m.split_pays({ name: people.find((p) => p.id === paidBy)?.name ?? m.person_unknown() }));
	const splitText = $derived.by(() => {
		if (split.mode === 'exact') return m.split_each_own();
		if (split.mode === 'shares') return m.split_shares();
		const inside = people.filter((p) => split.included[p.id]);
		if (!inside.length) return m.split_nobody();
		if (inside.length === 1) return inside[0].id === me ? m.split_only_you() : m.split_only({ name: inside[0].name });
		if (inside.length === people.length) return people.length === 2 ? m.split_half() : m.split_all({ count: people.length });
		if (inside.length > 3) return m.split_some({ count: inside.length, total: people.length });
		return m.split_between({ names: listOf(inside.map((p) => (p.id === me ? m.you_in_list() : p.name))) });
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
		<div class="stepper" role="group" aria-label={m.split_shares_of({ name })}>
			<button
				type="button"
				aria-label={m.split_less({ name })}
				disabled={!split.shares[id]}
				onclick={() => split.addShares(id, -1)}>−</button
			>
			<output class="num">{split.shares[id]}</output>
			<button
				type="button"
				id="split-{id}"
				aria-describedby="split-error"
				aria-label={m.split_more({ name })}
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
			<FieldError id="part-{id}-error" text={m.amount_unclear({ example: toInput(1250, currency) })} />
		</div>
	{/if}
{/snippet}

<div class="field" role="group" aria-labelledby="split-caption">
	<span id="split-caption" class="caption">{m.split_title()}</span>
	<details class="list" bind:open>
		<summary class="row">
			<span class="grow">{payerText}<br /><span class="small muted">{splitText}</span></span>
			<span class="arrow muted"><Icon name="chevron-right" /></span>
		</summary>
		<div class="more">
			<div class="field">
				<label for="payer">{m.split_payer()}</label>
				<select id="payer" bind:value={paidBy}>
					{#each people as person (person.id)}
						<option value={person.id}>{person.id === me ? m.person_you({ name: person.name }) : person.name}</option>
					{/each}
				</select>
			</div>

			<fieldset>
				<legend>{m.split_how()}</legend>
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
					<p class="small muted under">{m.split_shares_help()}</p>
				{/if}
				{#if split.mode === 'exact' && amount && split.remaining !== 0 && !error}
					<p class="small muted under">{(split.remaining > 0 ? m.split_missing : m.split_extra)({ amount: money(Math.abs(split.remaining)) })}</p>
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
