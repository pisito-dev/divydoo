<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createCatalog } from '#lib/expenses/category.ts';
	import ScreenTitle from '#lib/components/ui/ScreenTitle.svelte';
	import SpentByCategory from '#lib/components/expenses/SpentByCategory.svelte';
	import SpentByPerson from '#lib/components/expenses/SpentByPerson.svelte';
	import { currentUser, isMe, watchGroup } from '#lib/data.ts';
	import { monthLabel } from '#lib/common/dates.ts';
	import { groupBy } from '#lib/common/group-by.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { summarize } from '#lib/expenses/summary.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	/** From a year's screen it opens with that year, and goes back to it. */
	const year = $derived(page.url.searchParams.get('year') ?? '');
	const back = $derived(year ? resolve('/groups/[id]/years/[year]', { id, year }) : resolve('/groups/[id]/[[tab=tab]]', { id }));
	/** "2025", "2025-12" or, if it's everything, nothing. */
	let period = $derived(year);

	const people = $derived($data?.people ?? []);
	const expenses = $derived($data?.expenses ?? []);
	const months = $derived([...new Set(expenses.map((e) => e.date.slice(0, 7)))].sort().reverse());
	const years = $derived(groupBy(months, (month) => month.slice(0, 4)));
	const summary = $derived(
		summarize(people.map((p) => p.id), expenses.filter((e) => e.date.startsWith(period)), createCatalog($data?.categories, expenses))
	);
	const money = (amount: number) => formatMoney(amount, $data?.group?.currency ?? 'EUR');
</script>

{#snippet options(months: string[])}
	{#each months as value (value)}<option {value}>{monthLabel(value, true)}</option>{/each}
{/snippet}

<main>
	<ScreenTitle title={m.hero_expenses()} href={back} group={$data?.group} />
	{#if $data && !expenses.length}
		<p>{m.summary_empty()}</p>
	{:else if $data}
		{#if months.length > 1}
			<div class="field period">
				<label for="period">{m.summary_period()}</label>
				<select id="period" bind:value={period}>
					<option value="">{m.summary_all()}</option>
					{#each years as [value, months] (value)}
						{#if years.size > 1}
							<optgroup label={value}>
								<option {value}>{m.summary_year({ year: value })}</option>
								{@render options(months)}
							</optgroup>
						{:else}
							{@render options(months)}
						{/if}
					{/each}
				</select>
			</div>
		{/if}
		<p class="total num" style:--length={money(summary.total).length}>{money(summary.total)}</p>

		<h2>{m.summary_what()}</h2>
		<SpentByCategory categories={summary.categories} total={summary.total} {money} />
		<h2>{m.summary_who()}</h2>
		<SpentByPerson {people} spending={summary.people} me={people.find((p) => isMe(p, $currentUser.email))} {money} />
		<p class="small muted">{m.summary_note()}</p>
	{/if}
</main>

<style>
	.period {
		margin-top: 1rem;
	}
	.total {
		margin: 1rem 0 0;
	}
</style>
