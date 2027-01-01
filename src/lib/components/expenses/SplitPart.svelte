<!-- One person's part, depending on how it's split: a checkbox, some shares or an amount. -->
<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import { formatMoney, toInput } from '#lib/money/money.ts';
	import type { SplitDraft } from '#lib/expenses/split-draft.svelte.ts';
	import { nameForYou } from '#lib/people/people.ts';
	import { m } from '#lib/paraglide/messages.js';
	import FieldError from '../ui/FieldError.svelte';
	import Stepper from '../ui/Stepper.svelte';

	interface Props {
		split: SplitDraft;
		person: Person;
		/** Your id in the group. */
		me?: string;
		amount: number | null;
		currency: string;
		/** Whether errors show yet. */
		tried: boolean;
		/** The whole split doesn't add up. */
		invalid: boolean;
	}
	let { split, person, me, amount, currency, tried, invalid }: Props = $props();

	const { id, name } = $derived(person);
	const shown = $derived(nameForYou(person, me));
	const bad = $derived(tried && split.badPart === id);
	const money = (value = 0) => formatMoney(value, currency);
</script>

{#if split.mode === 'equal'}
	<label class="row">
		<input
			id="split-{id}"
			type="checkbox"
			aria-describedby="split-error"
			bind:checked={() => split.included[id], (value) => split.include(id, value)}
		/>
		<span class="grow">{shown}</span>
		{#if amount}<span class="num muted">{money(split.equalSplits[id])}</span>{/if}
	</label>
{:else if split.mode === 'shares'}
	<div class="row">
		<span class="grow">
			{shown}
			{#if amount}<br /><span class="num small muted">{money(split.shareSplits[id])}</span>{/if}
		</span>
		<Stepper
			id="split-{id}"
			value={split.shares[id]}
			label={m.split_shares_of({ name })}
			less={m.split_less({ name })}
			more={m.split_more({ name })}
			describedby="split-error"
			onstep={(by) => split.addShares(id, by)}
		/>
	</div>
{:else}
	<div class="row">
		<label class="grow" for="part-{id}">{shown}</label>
		<input
			id="part-{id}"
			class="part num"
			inputmode="decimal"
			autocomplete="off"
			placeholder={toInput(0, currency)}
			aria-invalid={bad || invalid}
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
{/if}

<style>
	.row {
		font-weight: 500;
	}
	.part-error {
		padding-bottom: 0.7rem;
		text-align: right;
	}
	.row input.part {
		width: 7.5rem;
		text-align: right;
	}
</style>
