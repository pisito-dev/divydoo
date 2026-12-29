<!-- Ocupa la pantalla del grupo mientras se busca. -->
<script lang="ts" module>
	/** Lo escrito se conserva al abrir un gasto y volver. Al abrir el buscador, se vacía. */
	const last = $state({ group: '', query: '', payer: '' });
	export const clearSearch = (group = '') => Object.assign(last, { group, query: '', payer: '' });
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { totalOf } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { formatMoney } from '#lib/money.ts';
	import { matches, wordsOf } from '#lib/search.ts';
	import Icon from './Icon.svelte';
	import Movements from './Movements.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		people: Person[];
		me?: Person;
		catalog: Catalog;
		nameOf: (id: string) => string;
		gone: Set<string>;
		oncancel: () => void;
	}
	let { group, expenses, people, me, catalog, nameOf, gone, oncancel }: Props = $props();
	untrack(() => last.group !== group.id && clearSearch(group.id));

	let input = $state<HTMLInputElement>();
	export const focus = () => input?.focus();

	/** Solo quienes han pagado algo; tú, primero. */
	const payers = $derived(
		people
			.filter((p) => expenses.some((e) => e.paidBy === p.id))
			.sort((a, b) => Number(b.id === me?.id) - Number(a.id === me?.id))
	);
	/** Si ya no hay nada suyo, su botón no sale: no puede seguir filtrando. */
	const payer = $derived(payers.some((p) => p.id === last.payer) ? last.payer : '');
	const words = $derived(wordsOf(last.query));
	const found = $derived(
		expenses.filter(
			(e) =>
				(!payer || e.paidBy === payer) &&
				matches(words, [e.title || 'Gasto', e.note, catalog.of(e).name, nameOf(e.paidBy)])
		)
	);
	const total = $derived(found.reduce((sum, e) => sum + totalOf(e.splits), 0));
</script>

{#snippet chip(id: string, label: string)}
	<button type="button" class="chip" aria-pressed={payer === id} onclick={() => (last.payer = id)}>{label}</button>
{/snippet}

<h1 class="hidden">Buscar en {group.name}</h1>
<form
	role="search"
	onsubmit={(event) => {
		// Ya se ha buscado al escribir: solo esconde el teclado.
		event.preventDefault();
		input?.blur();
	}}
>
	<div class="box">
		<Icon name="search" />
		<input
			bind:this={input}
			bind:value={last.query}
			type="search"
			aria-label="Buscar gastos"
			placeholder="Buscar gastos"
			autocomplete="off"
			enterkeyhint="search"
		/>
		{#if last.query}
			<button
				type="button"
				class="link"
				aria-label="Borrar lo escrito"
				onclick={() => {
					last.query = '';
					focus();
				}}><span aria-hidden="true">×</span></button
			>
		{/if}
	</div>
	<button type="button" class="link" onclick={oncancel}>Cancelar</button>
</form>

{#if payers.length > 1}
	<div class="chips" role="group" aria-label="Quién ha pagado">
		{@render chip('', 'Todos')}
		{#each payers as person (person.id)}
			{@render chip(person.id, person.id === me?.id ? 'Pagaste tú' : `Pagó ${person.name}`)}
		{/each}
	</div>
{/if}

<p class="sum" role="status">
	{#if found.length}
		<span class="muted">{found.length === 1 ? '1 gasto' : `${found.length} gastos`}</span>
		<strong class="num">{formatMoney(total, group.currency)}</strong>
	{:else}
		<span class="none"><strong>No hay ningún gasto así</strong><br /><span class="muted">Prueba con otra palabra{payer ? ' o quita el filtro' : ''}.</span></span>
	{/if}
</p>
{#if found.length}
	<Movements {group} {expenses} {found} {words} payments={[]} {me} {catalog} {nameOf} {gone} />
{/if}

<style>
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	form {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.box {
		position: relative;
		flex: 1;
		min-width: 0;
	}
	.box > :global(svg) {
		position: absolute;
		left: 0.8rem;
		top: 50%;
		translate: 0 -50%;
		color: var(--muted);
		pointer-events: none;
	}
	input {
		appearance: none;
		padding-inline: 2.7rem;
	}
	/* Chrome pone su propia cruz. */
	input::-webkit-search-cancel-button {
		display: none;
	}
	.box button {
		position: absolute;
		right: 0;
		top: 0;
		width: 2.75rem;
		height: 100%;
		color: var(--muted);
		font-size: 1.5rem;
		line-height: 1;
	}
	/* De lado a lado de la pantalla, para que se vea que hay más. */
	.chips {
		display: flex;
		gap: 0.4rem;
		margin: 0.5rem -1rem 0;
		padding: 0.25rem 1rem;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.chip {
		flex: none;
		min-height: 2.75rem;
		padding: 0.3rem 0.95rem;
		border-color: transparent;
		border-radius: 99px;
		background: var(--tint);
		font-size: 0.95rem;
	}
	.chip[aria-pressed='true'] {
		background: var(--brand);
		color: var(--on-brand);
	}
	.sum {
		display: flex;
		justify-content: space-between;
		margin: 1rem 0 -0.5rem;
	}
	.none {
		flex: 1;
		padding: 2rem 0;
		text-align: center;
	}
</style>
