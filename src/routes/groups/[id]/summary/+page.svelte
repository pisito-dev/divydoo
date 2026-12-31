<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createCatalog } from '#lib/category.ts';
	import Avatar from '#lib/components/Avatar.svelte';
	import CategoryTile from '#lib/components/CategoryTile.svelte';
	import ScreenTitle from '#lib/components/ScreenTitle.svelte';
	import { colorStyle } from '#lib/colors.ts';
	import { db, isMe, watchGroup } from '#lib/data.ts';
	import { monthLabel } from '#lib/dates.ts';
	import { groupBy } from '#lib/group-by.ts';
	import { locale } from '#lib/locale.svelte.ts';
	import { formatMoney } from '#lib/money.ts';
	import { present } from '#lib/people.ts';
	import { summarize } from '#lib/summary.ts';
	import { m } from '#lib/paraglide/messages.js';

	const id = $derived(page.params.id ?? '');
	const data = $derived(watchGroup(id));
	const user = db.cloud.currentUser;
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
	const percent = (amount: number) =>
		(amount / summary.total).toLocaleString(locale(), { style: 'percent', maximumFractionDigits: 0 });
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
		<ul class="list">
			{#each summary.categories as [category, amount] (category.id)}
				<li class="line" style={colorStyle(category.color)}>
					<div class="tile"><CategoryTile {category} /></div>
					<span class="grow category"><span class="cut">{category.name}</span><span class="small muted num">{percent(amount)}</span></span>
					<strong class="num">{money(amount)}</strong>
					<span class="track" aria-hidden="true">
						<span style:width="{(amount / summary.categories[0][1]) * 100}%"></span>
					</span>
				</li>
			{/each}
		</ul>

		<h2>{m.summary_who()}</h2>
		<ul class="list">
			{#each present(people, (id) => Boolean(summary.people.get(id)?.paid || summary.people.get(id)?.share)) as person (person.id)}
				{const row = $derived(summary.people.get(person.id) ?? { paid: 0, share: 0 })}
				{const you = $derived(isMe(person, $user.email))}
				<li class="row who">
					<Avatar {person} {people} />
					<span class="grow cut">{you ? m.person_you({ name: person.name }) : person.name}</span>
					<span class="amounts num">
						<span class="small muted">{you ? m.summary_you_paid() : m.summary_paid()}</span><strong>{money(row.paid)}</strong>
						<span class="small muted">{you ? m.expense_your_share() : m.summary_share()}</span><span>{money(row.share)}</span>
					</span>
				</li>
			{/each}
		</ul>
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
	.line {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 0.3rem 0.75rem;
		padding: 0.7rem 0.82rem;
	}
	.tile {
		grid-row: span 2;
	}
	.category {
		display: flex;
		align-items: baseline;
		gap: 0.35em;
	}
	.track {
		grid-column: 2 / -1;
		height: 0.5rem;
		border-radius: 99px;
		background: var(--tint);
	}
	.track span {
		display: block;
		height: 100%;
		min-width: 0.5rem;
		border-radius: 99px;
		background: var(--cat-bar);
	}
	/* With a long amount, it goes below the name. */
	.who {
		flex-wrap: wrap;
		row-gap: 0;
	}
	/* The amounts fit beside it on almost any phone: a long name gets cut. */
	.who .grow {
		min-width: 4.4rem;
	}
	.amounts {
		margin-left: auto;
		display: grid;
		grid-template-columns: auto auto;
		align-items: baseline;
		gap: 0 0.6rem;
		text-align: right;
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.line {
			display: flex;
			flex-wrap: wrap;
		}
		.line > .tile {
			display: none;
		}
		.line > .grow,
		.track {
			flex: 1 0 100%;
		}
		.amounts {
			margin-left: 0;
			grid-template-columns: auto;
			text-align: left;
		}
	}
</style>
