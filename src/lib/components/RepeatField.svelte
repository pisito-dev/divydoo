<!-- Cada cuánto se repite el gasto. Apagado, es solo una fila con un interruptor. -->
<script lang="ts">
	import { defaultDay, type Repeat, type Unit } from '#lib/repeat.js';
	import { nextText, units, weekdays, type RepeatDraft } from '#lib/repeat-text.ts';
	import { today } from '#lib/data.ts';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';

	interface Props {
		draft: RepeatDraft;
		/** La fecha del gasto. */
		date: string;
		/** Lo que se guardaría. Vacío si falta algo. */
		repeat?: Repeat;
		error: string;
		/** Cuántos habrían salido ya desde la fecha del gasto. */
		missing: number;
	}
	let { draft = $bindable(), date, repeat, error, missing }: Props = $props();

	const day = $derived(draft.day ?? defaultDay(date || today(), draft.unit));
	const setDay = (value: number) => (draft.day = value);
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
		<span class="grow">Se repite</span>
		<input class="switch" type="checkbox" role="switch" bind:checked={draft.on} />
	</label>
	{#if draft.on}
		<div class="more">
			<div class="field">
				<label for="repeat-every">Cada</label>
				<div class="every">
					<input id="repeat-every" class="num" inputmode="numeric" autocomplete="off" maxlength="2" aria-invalid={Boolean(error)} aria-describedby="repeat-error" bind:value={draft.every} />
					<select aria-label="Unidad" bind:value={() => draft.unit, setUnit}>
						{#each Object.entries(units) as [value, names] (value)}<option {value}>{names[many ? 1 : 0]}</option>{/each}
					</select>
				</div>
				<FieldError id="repeat-error" text={error} />
			</div>
			{#if draft.unit === 'week' || draft.unit === 'month'}
				<div class="field">
					<label for="repeat-day">El día</label>
					<select id="repeat-day" bind:value={() => day, setDay}>
						{#if draft.unit === 'week'}
							{#each weekdays as name, i (name)}<option value={i + 1}>{name}</option>{/each}
						{:else}
							{#each { length: 31 }, i}<option value={i + 1}>{i + 1}</option>{/each}
						{/if}
					</select>
				</div>
			{/if}
			{#if missing}
				<label class="fill">
					<input type="checkbox" bind:checked={draft.fill} />
					{missing === 1 ? 'Apuntar también el que falta hasta hoy' : `Apuntar también los ${missing} que faltan hasta hoy`}
				</label>
			{/if}
			{#if repeat}<p class="small muted" aria-live="polite">{nextText(repeat, today())}</p>{/if}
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
	p {
		margin: 0;
	}
</style>
