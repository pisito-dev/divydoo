<!-- En el buscador, quedarse con los gastos que ha pagado una persona. Con color cuando está puesto. -->
<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from './Arrow.svelte';

	interface Props {
		payers: Person[];
		/** El id, o vacío si vale cualquiera. */
		value: string;
		textOf: (payer: Person) => string;
	}
	let { payers, value = $bindable(), textOf }: Props = $props();
</script>

<div class={{ on: value }}>
	<select bind:value aria-label={m.search_payer()}>
		<option value="">{m.search_all()}</option>
		{#each payers as person (person.id)}<option value={person.id}>{textOf(person)}</option>{/each}
	</select>
	<Arrow muted={false} />
</div>

<style>
	div {
		position: relative;
		width: fit-content;
		max-width: 100%;
		margin-top: 0.75rem;
		border-radius: 99px;
		background: var(--tint);
	}
	.on {
		background: var(--brand);
		color: var(--on-brand);
	}
	select {
		field-sizing: content; /* donde se sepa, del ancho de lo elegido */
		width: auto;
		max-width: 100%;
		min-height: 2.75rem;
		padding: 0.3rem 2.5rem 0.3rem 1rem;
		border-color: transparent;
		border-radius: inherit;
		background: none;
		color: inherit;
		font-size: 0.95rem;
		font-weight: 600;
		text-overflow: ellipsis;
	}
	/* La lista que se abre no lleva el color del botón. */
	option {
		background: var(--surface);
		color: var(--ink);
	}
	div > :global(.arrow) {
		position: absolute;
		inset: 0 0.8rem 0 auto;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
</style>
