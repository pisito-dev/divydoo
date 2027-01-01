<!-- Who pays and how it's split. Folded, with a summary: usually you pay and it's split evenly. -->
<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import type { SplitDraft } from '#lib/expenses/split-draft.svelte.ts';
	import { nameForYou } from '#lib/people/people.ts';
	import { payerText, splitText } from '#lib/expenses/split-text.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import FieldError from '../ui/FieldError.svelte';
	import SplitPart from './SplitPart.svelte';

	interface Props {
		split: SplitDraft;
		people: Person[];
		/** Your id in the group. */
		me?: string;
		amount: number | null;
		currency: string;
		payerError: string;
		/** The split's. */
		error: string;
		/** Whether errors show yet. */
		tried: boolean;
		paidBy: string;
		open: boolean;
	}
	let { split, people, me, amount, currency, payerError, error, tried, paidBy = $bindable(), open = $bindable() }: Props = $props();

	const money = (value: number) => formatMoney(value, currency);
	const modes = [
		['equal', m.split_equal()],
		['shares', m.split_shares()],
		['exact', m.split_exact()]
	] as const;
</script>

<div class="field" role="group" aria-labelledby="split-caption">
	<span id="split-caption" class="caption">{m.split_title()}</span>
	<details class="list" bind:open>
		<summary class="row">
			<span class="grow">{payerText(paidBy, people, me)}<br /><span class="small muted">{splitText(split, people, me)}</span></span>
			<Arrow />
		</summary>
		<div class="more">
			<div class="field">
				<label for="payer">{m.split_payer()}</label>
				<select id="payer" aria-invalid={Boolean(payerError)} aria-describedby="payer-error" bind:value={paidBy}>
					{#each people as person (person.id)}
						<option value={person.id}>{nameForYou(person, me)}</option>
					{/each}
				</select>
				<FieldError id="payer-error" text={payerError} />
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
						<li><SplitPart {split} {person} {me} {amount} {currency} {tried} invalid={Boolean(error)} /></li>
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
		padding-inline: 0.9rem; /* level with the text typed in the fields */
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
	.split-error {
		margin-top: 0.5rem;
	}
</style>
