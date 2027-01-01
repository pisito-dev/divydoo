<!-- A payment in the group's list. -->
<script lang="ts">
	import { dayLabel } from '#lib/common/dates.ts';
	import type { Movement } from '#lib/expenses/movements.ts';
	import CountedMoney from './CountedMoney.svelte';
	import Icon from '../ui/Icon.svelte';

	interface Props {
		entry: Movement;
		currency: string;
		/** Without it, it can only be looked at. */
		href?: string;
	}
	let { entry, currency, href }: Props = $props();
</script>

<svelte:element this={href ? 'a' : 'div'} class="row" {href}>
	<span class="tile"><Icon name="payment" /></span>
	<span class="grow"><strong>{entry.title}</strong><br /><span class="small muted">{entry.detail} · <span class="num">{dayLabel(entry.date, true)}</span></span></span>
	<strong class="num"><CountedMoney id={entry.id} value={entry.amount} {currency} /></strong>
</svelte:element>

<style>
	.tile {
		background: light-dark(#e6f3ee, #24413a);
		color: light-dark(#3b7a66, #9fcfbf);
	}
</style>
