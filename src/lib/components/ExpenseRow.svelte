<!-- Un gasto en la lista del grupo. -->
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
		/** Las que se señalan. */
		words: string[];
	}
	let { entry, groupId, currency, words }: Props = $props();

	/** Al volver, se vuelve al buscador: el del grupo o el del año. */
	const back = $derived(!page.url.searchParams.has('search') ? '' : page.params.year ? `?search=${page.params.year}` : '?search');

	/** Dónde empieza la última palabra: la marca de que se repite va pegada a ella, para que no caiga sola a otra línea. */
	const cut = $derived(entry.title.lastIndexOf(' ') + 1);
</script>

<a class="row" href="{resolve('/groups/[id]/expenses/[expenseId]', { id: groupId, expenseId: entry.id })}{back}">
	<CategoryTile category={entry.category} />
	<span class="grow"><strong>{#if entry.repeats}<Marked text={entry.title.slice(0, cut)} {words} /><span class={{ together: entry.title.length - cut < 20 }}
				><Marked text={entry.title.slice(cut)} {words} /><span class="repeats" role="img" aria-label={m.expense_repeats()}><Icon name="repeat" /></span></span
			>{:else}<Marked text={entry.title} {words} />{/if}</strong><br /><span class="small muted">{entry.detail} · {dayLabel(entry.date, true)}</span>
		{#if entry.stopped}<span class="stopped small">{stoppedText[entry.stopped]()}</span>{/if}
		{#if entry.note}<span class="note small muted"><Marked text={entry.note} {words} /></span>{/if}</span
	>
	<span class="end num">
		<strong><CountedMoney id={entry.id} value={entry.amount} {currency} /></strong>
		{#if entry.original}<br /><span class="small muted">{formatMoney(entry.original.amount, entry.original.currency)}</span>{/if}
		{#if entry.share !== undefined}
			<br /><span class="small muted">{#if entry.share}{m.expense_your_share()} <CountedMoney id="{entry.id}:share" value={entry.share} {currency} />{:else}{m.expense_not_in()}{/if}</span>
		{/if}
	</span>
</a>

<style>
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
		text-align: right;
	}
</style>
