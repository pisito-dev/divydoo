<!-- Ocupa la pantalla del grupo mientras se busca. -->
<script lang="ts" module>
	/** Lo escrito se conserva al abrir un gasto y volver. Al abrir el buscador, se vacía. */
	const last = $state({ group: '', query: '', payer: '' });
	let counted = false;
	export function clearSearch(group = '') {
		Object.assign(last, { group, query: '', payer: '' });
		counted = false;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { spentIn } from '#lib/balances.ts';
	import type { Catalog } from '#lib/category.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { track } from '#lib/events.ts';
	import { locale } from '#lib/locale.svelte.ts';
	import { groupLook } from '#lib/look.ts';
	import { formatMoney } from '#lib/money.ts';
	import { matches, wordsOf } from '#lib/search.ts';
	import { m } from '#lib/paraglide/messages.js';
	import BackLink from './BackLink.svelte';
	import Icon from './Icon.svelte';
	import Movements from './Movements.svelte';
	import PayerFilter from './PayerFilter.svelte';
	import SearchBox from './SearchBox.svelte';
	import StickyBar from './StickyBar.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		people: Person[];
		me?: Person;
		catalog: Catalog;
		nameOf: (id: string) => string;
		gone: Set<string>;
	}
	let { group, expenses, people, me, catalog, nameOf, gone }: Props = $props();
	untrack(() => last.group !== group.id && clearSearch(group.id));

	const back = $derived(resolve('/groups/[id]/[[tab=tab]]', { id: group.id }));
	let input = $state<SearchBox>();
	export const focus = () => input?.focus();

	/** Solo quienes han pagado algo; tú, primero, y los demás por orden alfabético. */
	const payers = $derived(
		people
			.filter((p) => expenses.some((e) => e.paidBy === p.id))
			.sort((a, b) => Number(b.id === me?.id) - Number(a.id === me?.id) || a.name.localeCompare(b.name, locale()))
	);
	const filterable = $derived(payers.length > 1);
	/** Si ya no hay nada suyo, su botón no sale: no puede seguir filtrando. */
	const payer = $derived(payers.some((p) => p.id === last.payer) ? last.payer : '');
	const textOf = (person: Person) => (person.id === me?.id ? m.paid_by_you() : m.paid_by({ name: person.name }));
	const words = $derived(wordsOf(last.query));
	$effect(() => {
		if (!words.length || counted) return;
		counted = true;
		track('search-used');
	});
	const found = $derived(
		expenses.filter(
			(e) =>
				(!payer || e.paidBy === payer) &&
				matches(words, [e.title || m.expense_untitled(), e.note, catalog.of(e).name, nameOf(e.paidBy)])
		)
	);
	/** Lo que se busca, para la barra fija: «Luz» · Pagó Eva. */
	const sought = $derived(
		[last.query.trim() && `«${last.query.trim()}»`, ...payers.filter((p) => p.id === payer).map(textOf)].filter(Boolean).join(' · ')
	);
	const total = $derived(spentIn(found));
</script>

{#snippet payerFilter()}
	<PayerFilter {payers} {me} {textOf} bind:value={() => payer, (id) => (last.payer = id)} />
{/snippet}

<BackLink href={back} {group} />
<h1 class="hidden">{m.search_title({ group: group.name })}</h1>
<form
	role="search"
	onsubmit={(event) => {
		// Ya se ha buscado al escribir: solo esconde el teclado.
		event.preventDefault();
		input?.blur();
	}}
>
	<SearchBox bind:this={input} bind:value={last.query} label={m.search_open()} placeholder={filterable ? m.search_short() : undefined} filter={filterable ? payerFilter : undefined} />
</form>
<StickyBar title={sought || m.search_open()} groupName={group.name} look={groupLook(group)} href={back} place={group.name}>
	{#snippet action()}
		<button class="link" aria-label={m.search_open()} onclick={focus}><Icon name="search" /></button>
	{/snippet}
</StickyBar>

<p class="sum" role="status">
	{#if found.length}
		<span class="muted">{m.expenses_count({ count: found.length })}</span>
		<strong class="num">{formatMoney(total, group.currency)}</strong>
	{:else}
		<span class="none"><strong>{m.search_none()}</strong><br /><span class="muted">{payer ? m.search_none_filter() : m.search_none_text()}</span></span>
	{/if}
</p>
{#if found.length}
	<Movements {group} {expenses} {found} {words} payments={[]} {me} {catalog} {nameOf} {gone} />
{/if}

<style>
	form {
		display: block;
		margin: 0.5rem 0 0;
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
