<!-- An expense in the group's list. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { dayLabel } from '#lib/dates.ts';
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
</script>

{#snippet title()}
	<span class="title">
		<strong class={{ cut: !words.length }}><Marked text={entry.title} {words} /></strong>
		{#if entry.repeats}<span class="repeats" role="img" aria-label={m.expense_repeats()}><Icon name="repeat" /></span>{/if}
	</span>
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
		{#if entry.share}
			<span class="line">{@render title()}{@render amount()}</span>
			<span class="line details small muted">
				{@render payer()}
				<span class="share num">{m.expense_your_share()} <CountedMoney id="{entry.id}:share" value={entry.share} {currency} /></span>
			</span>
		{:else}
			<span class="line">{@render title()}</span>
			<span class="line small muted">{@render payer()}</span>
		{/if}
		{#if entry.share === 0}<span class="hidden">{m.expense_not_in()}</span>{/if}
		{#if entry.stopped}<span class="stopped small">{stoppedText[entry.stopped]()}</span>{/if}
		{#if entry.note}<span class="note small muted"><Marked text={entry.note} {words} /></span>{/if}
	</span>
	{#if !entry.share}{@render amount()}{/if}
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
	.title,
	.payer {
		display: flex;
		gap: 0.3em;
	}
	/* The title and the name are what gets cut, never the date or the amounts. When searching, the title shows whole. */
	.cut,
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
	.repeats {
		flex: none;
		margin-top: 0.15rem; /* level with the first line's letters */
		color: var(--muted);
	}
	.repeats :global(svg) {
		width: 1rem;
		height: 1rem;
		stroke-width: 2;
	}
	.share {
		margin-left: auto;
	}
	/* With very large text or zoom (app.css). */
	@media (max-width: 19.5em) {
		.line,
		.payer {
			flex-wrap: wrap;
		}
		.cut {
			white-space: normal;
		}
	}
</style>
