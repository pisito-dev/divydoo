<!-- How often the expense repeats. Off, it's just a row with a switch. -->
<script lang="ts">
	import { today } from '#lib/common/dates.ts';
	import { defaultDay, type Repeat, type Unit } from '#lib/recurring/repeat.js';
	import type { RepeatDraft } from '#lib/recurring/repeat-draft.ts';
	import { nextText, unitName, units, weekdays } from '#lib/recurring/repeat-text.ts';
	import type { Person } from '#lib/db.ts';
	import { nameForYou, present } from '#lib/people/people.ts';
	import { m } from '#lib/paraglide/messages.js';
	import FieldError from '../ui/FieldError.svelte';
	import Icon from '../ui/Icon.svelte';
	import Rich, { plain } from '../ui/Rich.svelte';

	interface Props {
		draft: RepeatDraft;
		/** The expense's date. */
		date: string;
		/** What would be saved. Empty if something is missing. */
		repeat?: Repeat;
		error: string;
		/** How many would already have come out since the expense's date. */
		missing: number;
		/** Whoever paid this one, if they're gone: someone has to be picked to pay the following ones. */
		gone?: Person;
		people: Person[];
		/** Your id in the group. */
		me?: string;
		/** How the following ones will differ. */
		change: string;
		/** Everyone else in the split has left. */
		alone: boolean;
	}
	let { draft = $bindable(), date, repeat, error, missing, gone, people, me, change, alone }: Props = $props();

	const day = $derived(draft.day ?? defaultDay(date || today(), draft.unit));
	const setDay = (value: number) => (draft.day = value);
	/** Empty if it hasn't been picked yet, or if that person has left too. */
	const payer = $derived(present(people).find((p) => p.id === draft.then?.paidBy)?.id ?? '');
	const many = $derived(draft.every.trim() !== '1');

	/** The 15th of the month says nothing about a week: when it changes, it follows the date again. */
	function setUnit(unit: Unit) {
		draft.unit = unit;
		draft.day = undefined;
	}
</script>

<div class="list">
	<label class="row">
		<span class="tile"><Icon name="repeat" /></span>
		<span class="grow">{m.expense_repeats()}</span>
		<input class="switch" type="checkbox" role="switch" bind:checked={draft.on} />
	</label>
	{#if draft.on}
		<div class="more">
			<div class="field">
				<label for="repeat-every">{m.repeat_every()}</label>
				<div class="every">
					<input id="repeat-every" class="num" inputmode="numeric" autocomplete="off" maxlength="2" aria-invalid={Boolean(error)} aria-describedby="repeat-error" bind:value={draft.every} />
					<select aria-label={m.repeat_unit()} bind:value={() => draft.unit, setUnit}>
						{#each units as value (value)}<option {value}>{unitName(value, many ? 2 : 1)}</option>{/each}
					</select>
				</div>
				<FieldError id="repeat-error" text={error} />
			</div>
			{#if draft.unit === 'week' || draft.unit === 'month'}
				<div class="field">
					<label for="repeat-day">{m.repeat_day()}</label>
					<select id="repeat-day" bind:value={() => day, setDay}>
						{#if draft.unit === 'week'}
							{#each weekdays() as name, i (name)}<option value={i + 1}>{name}</option>{/each}
						{:else}
							{#each { length: 31 }, i}<option value={i + 1}>{i + 1}</option>{/each}
						{/if}
					</select>
				</div>
			{/if}
			{#if missing && !alone && !(gone && !payer)}
				<label class="fill">
					<input type="checkbox" bind:checked={draft.fill} />
					{m.repeat_fill({ count: missing })}
				</label>
			{/if}
			{#if gone}
				<div class="field">
					<label for="repeat-payer">{m.repeat_who()}</label>
					<select id="repeat-payer" bind:value={() => payer, (value) => (draft.then = { ...draft.then, paidBy: value })}>
						{#if !payer}<option value="">{m.repeat_choose()}</option>{/if}
						{#each present(people) as person (person.id)}<option value={person.id}>{nameForYou(person, me)}</option>{/each}
					</select>
				</div>
			{/if}
			{#if gone && !payer}
				<p class="small error under">{m.repeat_gone({ name: gone.name })}</p>
			{:else if alone}
				<p class="small error under">{m.repeat_alone()}</p>
			{:else if repeat}<p class="small muted under" aria-live="polite">{nextText(repeat, today())}</p>{/if}
			{#if change}
				<div class="change">
					<p class="small"><Rich text={m.repeat_following({ change: plain(change) })} /></p>
					<button type="button" class="link" onclick={() => (draft.then = undefined)}>{m.action_remove()}</button>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.row {
		font-weight: 500;
		cursor: pointer;
	}
	.more {
		display: grid;
		gap: 0.9rem;
		padding: 0.9rem 0.82rem;
		border-top: 1px solid var(--line);
	}
	.every {
		display: grid;
		grid-template-columns: 4.5rem minmax(0, 1fr);
		gap: 0.6rem;
	}
	.fill {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		min-height: 2.75rem;
		font-weight: 500;
		cursor: pointer;
	}
	.change {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		padding: 0.3rem 0.3rem 0.3rem 0.8rem;
		border-radius: var(--radius);
		background: var(--tint);
	}
	p {
		margin: 0;
	}
</style>
