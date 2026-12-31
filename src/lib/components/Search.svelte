<!-- Ocupa la pantalla del grupo, o la de uno de sus años, mientras se busca. -->
<script lang="ts" module>
	/** Con menos gastos se ven todos de un vistazo: no hace falta la lupa. */
	export const ENOUGH = 10;
	/** El id del campo, para poner en él el cursor al abrir. */
	export const SEARCH_FIELD = 'search';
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
	import { monthLabel } from '#lib/dates.ts';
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
		/** Solo los de ese año. */
		year?: string;
	}
	let { group, expenses, people, me, catalog, nameOf, gone, year }: Props = $props();
	untrack(() => last.group !== group.id && clearSearch(group.id));

	const groupUrl = $derived(resolve('/groups/[id]/[[tab=tab]]', { id: group.id }));
	const back = $derived(year ? resolve('/groups/[id]/years/[year]', { id: group.id, year }) : groupUrl);
	const place = $derived(year ? `${group.name} · ${year}` : group.name);
	const inYear = ({ date }: Expense) => !year || date.startsWith(`${year}-`);
	let input = $state<SearchBox>();
	export const focus = () => input?.focus();

	/** Solo quienes han pagado algo; tú, primero, y los demás por orden alfabético. */
	const payers = $derived(
		people
			.filter((p) => expenses.some((e) => inYear(e) && e.paidBy === p.id))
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
	const anywhere = $derived(
		expenses.filter(
			(e) =>
				(!payer || e.paidBy === payer) &&
				matches(words, [e.title || m.expense_untitled(), e.note, catalog.of(e).name, nameOf(e.paidBy)])
		)
	);
	const found = $derived(anywhere.filter(inYear));
	/** Los que hay en otros años, si se está buscando algo en concreto. */
	const outside = $derived(words.length || payer ? anywhere.length - found.length : 0);
	/** Lo que se busca, para la barra fija: «Luz» · Pagó Eva. */
	const sought = $derived(
		[last.query.trim() && `«${last.query.trim()}»`, ...payers.filter((p) => p.id === payer).map(textOf)].filter(Boolean).join(' · ')
	);
	const noneText = $derived(outside ? m.search_outside({ count: outside, year: year ?? '' }) : payer ? m.search_none_filter() : m.search_none_text());
	const total = $derived(spentIn(found));
</script>

{#snippet payerFilter()}
	<PayerFilter {payers} {me} {textOf} bind:value={() => payer, (id) => (last.payer = id)} />
{/snippet}

<BackLink href={back} {group} label={year && place} />
{#if year}<h1>{year}</h1>{:else}<h1 class="hidden">{m.search_title({ group: group.name })}</h1>{/if}
<form
	role="search"
	onsubmit={(event) => {
		// Ya se ha buscado al escribir: solo esconde el teclado.
		event.preventDefault();
		input?.blur();
	}}
>
	<SearchBox
		id={SEARCH_FIELD}
		bind:this={input}
		bind:value={last.query}
		label={year ? m.search_title({ group: year }) : m.search_open()}
		placeholder={filterable ? m.search_short() : undefined}
		filter={filterable ? payerFilter : undefined}
	/>
</form>
<StickyBar title={sought || m.search_open()} groupName={place} look={groupLook(group)} href={back} {place}>
	{#snippet action()}
		<button class="link" aria-label={m.search_open()} onclick={focus}><Icon name="search" /></button>
	{/snippet}
</StickyBar>

<p class="sum" role="status">
	{#if found.length}
		<span class="muted">{m.expenses_count({ count: found.length })}</span>
		<strong class="num">{formatMoney(total, group.currency)}</strong>
	{:else}
		<span class="none"><strong>{m.search_none()}</strong><br /><span class="muted">{noneText}</span></span>
	{/if}
</p>
{#if found.length}
	<Movements {group} {expenses} {found} {words} payments={[]} {me} {catalog} {nameOf} {gone} monthName={(month) => monthLabel(month, year ? false : undefined)} />
{/if}
{#if outside}
	{#if found.length}
		<div class="list more">
			<a class="row new" href="{groupUrl}?search">
				<span class="tile new"><Icon name="search" /></span>
				<span class="grow">{m.search_everywhere()}<span class="sub">{m.search_outside({ count: outside, year: year ?? '' })}</span></span>
				<Icon name="chevron-right" />
			</a>
		</div>
	{:else}
		<p class="center"><a class="button" href="{groupUrl}?search">{m.search_everywhere()}</a></p>
	{/if}
{/if}

<style>
	form {
		display: block;
		margin: 0.5rem 0 0;
	}
	/* Debajo del año, que se ve. El título del grupo no. */
	h1:not(.hidden) + form {
		margin-top: 0.9rem;
	}
	.sum {
		display: flex;
		justify-content: space-between;
		margin: 1rem 0 -0.5rem;
	}
	.more {
		margin-top: 1.4rem;
	}
	.center {
		text-align: center;
	}
	.none {
		flex: 1;
		padding: 2rem 0;
		text-align: center;
	}
</style>
