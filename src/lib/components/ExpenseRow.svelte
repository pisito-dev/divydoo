<!-- An expense in the group's list. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { dayLabel } from '#lib/dates.ts';
	import { formatMoney } from '#lib/money.ts';
	import type { Movement } from '#lib/movements.ts';
	import { stoppedText } from '#lib/repeat-text.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CategoryTile from './CategoryTile.svelte';
	import CountedMoney from './CountedMoney.svelte';
	import Icon from './Icon.svelte';
	import Marked from './Marked.svelte';

	interface Props {
		entry: Extract<Movement, { kind: 'expenses' }>;
		groupId: string;
		currency: string;
		/** The ones that get highlighted. */
		words: string[];
	}
	let { entry, groupId, currency, words }: Props = $props();

	/** Going back returns to the search: the group's or the year's. */
	const back = $derived(!page.url.searchParams.has('search') ? '' : page.params.year ? `?search=${page.params.year}` : '?search');

	/** Where the last word starts: the repeat mark sticks to it, so that it doesn't end up alone on another line. */
	const cut = $derived(entry.title.lastIndexOf(' ') + 1);

	/** Whether anything goes below the amount. Otherwise it's centered, as in payments. */
	const below = $derived(Boolean(entry.original || entry.share));
</script>

{#snippet title()}
	<strong>{#if entry.repeats}<Marked text={entry.title.slice(0, cut)} {words} /><span class={{ together: entry.title.length - cut < 20 }}
				><Marked text={entry.title.slice(cut)} {words} /><span class="repeats" role="img" aria-label={m.expense_repeats()}><Icon name="repeat" /></span></span
			>{:else}<Marked text={entry.title} {words} />{/if}</strong>
{/snippet}

{#snippet amount()}
	<strong class="num"><CountedMoney id={entry.id} value={entry.amount} {currency} /></strong>
{/snippet}

<!-- Only the name shows, to fit on one line. Screen readers get the whole sentence. -->
{#snippet payer()}
	<span class="payer"
		><span class="hidden">{entry.detail}</span><span class="name" aria-hidden="true">{entry.payer}</span><span class="date">· {dayLabel(entry.date, true)}</span></span
	>
{/snippet}

<a class="row" href="{resolve('/groups/[id]/expenses/[expenseId]', { id: groupId, expenseId: entry.id })}{back}">
	<CategoryTile category={entry.category} />
	<span class="grow">
		{#if below}
			<span class="line">{@render title()}{@render amount()}</span>
			<span class="line details small muted">
				{@render payer()}
				<span class="end num">
					{#if entry.original}<span>{formatMoney(entry.original.amount, entry.original.currency)}</span>{/if}
					{#if entry.share}<span>{m.expense_your_share()} <CountedMoney id="{entry.id}:share" value={entry.share} {currency} /></span>{/if}
				</span>
			</span>
		{:else}
			<span class="line">{@render title()}</span>
			<span class="line small muted">{@render payer()}</span>
		{/if}
		{#if entry.share === 0}<span class="hidden">{m.expense_not_in()}</span>{/if}
		{#if entry.stopped}<span class="stopped small">{stoppedText[entry.stopped]()}</span>{/if}
		{#if entry.note}<span class="note small muted"><Marked text={entry.note} {words} /></span>{/if}
	</span>
	{#if !below}{@render amount()}{/if}
</a>

<style>
	/* Each line shares out its own width: a long title doesn't depend on what's below the amount. */
	.line {
		display: flex;
		justify-content: space-between;
		gap: 0 0.75rem;
	}
	.line > :first-child {
		min-width: 0;
	}
	/* On a narrow screen, your share goes below: otherwise there'd be no room for the name. */
	.details {
		flex-wrap: wrap;
	}
	.details > .payer {
		flex: 1 1 6.5rem;
	}
	.payer {
		display: flex;
		gap: 0.3em;
	}
	/* The name is what gets cut, never the date or the amounts. */
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.date {
		flex: none;
	}
	.note {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		font-style: italic;
	}
	.stopped {
		display: block;
		color: var(--minus);
	}
	.together {
		white-space: nowrap;
	}
	.repeats {
		display: inline-block;
		margin-left: 0.35rem;
		color: var(--muted);
		vertical-align: -0.15em;
	}
	.repeats :global(svg) {
		width: 1rem;
		height: 1rem;
		stroke-width: 2;
	}
	.end {
		display: grid;
		justify-items: end;
		margin-left: auto;
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.line,
		.payer {
			flex-wrap: wrap;
		}
	}
</style>
