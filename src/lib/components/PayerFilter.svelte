<!-- Dentro del buscador: quedarse con los gastos que ha pagado una persona. Con color cuando está puesto. -->
<script lang="ts">
	import type { Person } from '#lib/db.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from './Arrow.svelte';

	interface Props {
		payers: Person[];
		/** El id, o vacío si vale cualquiera. */
		value: string;
		/** Quién eres tú, si estás. */
		me?: Person;
		/** Lo que dice cada uno en la lista: «Pagó Eva». */
		textOf: (payer: Person) => string;
	}
	let { payers, value = $bindable(), me, textOf }: Props = $props();

	/** Cerrado solo cabe el nombre. */
	const chosen = $derived(payers.find((p) => p.id === value));
	const short = $derived(!chosen ? m.search_everyone() : chosen.id === me?.id ? m.you() : chosen.name);
</script>

<div class={{ on: value }}>
	<span class="pill" aria-hidden="true"><span class="name">{short}</span><Arrow muted={false} /></span>
	<!-- Invisible y encima de todo el alto de la caja, para acertar con el dedo. -->
	<select bind:value aria-label={m.search_payer()}>
		<option value="">{m.search_all()}</option>
		{#each payers as person (person.id)}<option value={person.id}>{textOf(person)}</option>{/each}
	</select>
</div>

<style>
	div {
		position: relative;
		flex: none;
		display: flex;
		max-width: 42%;
		padding: 0.35rem;
	}
	.pill {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		min-width: 0;
		padding: 0 0.5rem 0 0.8rem;
		border-radius: 10px;
		background: var(--tint);
		font-size: 0.95rem;
		font-weight: 600;
	}
	.on .pill {
		background: var(--brand);
		color: var(--on-brand);
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pill > :global(.arrow) {
		flex: none;
		display: grid;
	}
	div:has(:focus-visible) .pill {
		outline: 3px solid var(--brand);
		outline-offset: 2px;
	}
	select {
		position: absolute;
		inset: 0;
		height: 100%;
		min-height: 0;
		opacity: 0;
		cursor: pointer;
	}
</style>
