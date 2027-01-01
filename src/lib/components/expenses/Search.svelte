<!-- Takes over the group's screen, or the one of its past years, while searching. -->
<script lang="ts" module>
	/** With fewer expenses they can all be seen at a glance: no need for the magnifier. */
	export const ENOUGH = 10;
	/** The field's id, to put the cursor in it on opening. */
	export const SEARCH_FIELD = 'search';
	/** What's typed is kept when opening an expense and coming back. Opening the search clears it. */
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
	import { spentIn } from '#lib/money/balances.ts';
	import type { Catalog } from '#lib/expenses/category.ts';
	import { monthLabel } from '#lib/common/dates.ts';
	import type { Expense, Group, Person } from '#lib/db.ts';
	import { track } from '#lib/stats/events.ts';
	import { locale } from '#lib/common/locale.svelte.ts';
	import { groupLook } from '#lib/groups/look.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { matches, wordsOf } from '#lib/expenses/search.ts';
	import { m } from '#lib/paraglide/messages.js';
	import BackLink from '../ui/BackLink.svelte';
	import Icon from '../ui/Icon.svelte';
	import Movements from './Movements.svelte';
	import PayerFilter from './PayerFilter.svelte';
	import SearchBox from '../ui/SearchBox.svelte';
	import StickyBar from '../ui/StickyBar.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		people: Person[];
		me?: Person;
		catalog: Catalog;
		nameOf: (id: string) => string;
		gone: Set<string>;
		/** Only that year's. */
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

	/** Only those who have paid something; you first, and the rest alphabetically. */
	const payers = $derived(
		people
			.filter((p) => expenses.some((e) => inYear(e) && e.paidBy === p.id))
			.sort((a, b) => Number(b.id === me?.id) - Number(a.id === me?.id) || a.name.localeCompare(b.name, locale()))
	);
	const filterable = $derived(payers.length > 1);
	/** If nothing of theirs is left, their option isn't there: it can't go on filtering. */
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
	/** How many there are in other years, if something in particular is being searched for. */
	const outside = $derived(words.length || payer ? anywhere.length - found.length : 0);
	/** What's being searched for, for the sticky bar: "Rent" · Eva paid. */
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
		// The search already happened while typing: this only hides the keyboard.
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
	/* Below the year, which is visible. The group's title isn't. */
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
