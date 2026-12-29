<!-- Cada cuánto se repite el gasto. Apagado, es solo una fila con un interruptor. -->
<script lang="ts">
	import { today } from '#lib/dates.ts';
	import { defaultDay, type Repeat, type Unit } from '#lib/repeat.js';
	import type { RepeatDraft } from '#lib/repeat-draft.ts';
	import { nextText, unitName, units, weekdays } from '#lib/repeat-text.ts';
	import type { Person } from '#lib/db.ts';
	import { present } from '#lib/people.ts';
	import { m } from '#lib/paraglide/messages.js';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';
	import Rich, { plain } from './Rich.svelte';

	interface Props {
		draft: RepeatDraft;
		/** La fecha del gasto. */
		date: string;
		/** Lo que se guardaría. Vacío si falta algo. */
		repeat?: Repeat;
		error: string;
		/** Cuántos habrían salido ya desde la fecha del gasto. */
		missing: number;
		/** Quien pagó este, si ya no está: hay que elegir quién paga los siguientes. */
		gone?: Person;
		people: Person[];
		/** En qué serán distintos los siguientes. */
		change: string;
		/** Los demás del reparto se han ido. */
		alone: boolean;
	}
	let { draft = $bindable(), date, repeat, error, missing, gone, people, change, alone }: Props = $props();

	const day = $derived(draft.day ?? defaultDay(date || today(), draft.unit));
	const setDay = (value: number) => (draft.day = value);
	/** Vacío si aún no se ha elegido, o si esa persona también se ha ido. */
	const payer = $derived(present(people).find((p) => p.id === draft.then?.paidBy)?.id ?? '');
	const many = $derived(draft.every.trim() !== '1');

	/** El 15 del mes no dice nada de una semana: al cambiar, vuelve a seguir a la fecha. */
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
						{#each present(people) as person (person.id)}<option value={person.id}>{person.name}</option>{/each}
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
