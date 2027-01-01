<!-- On an earlier one in a series: how often it repeats, and how to get to the last one, which is where it's changed. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { theOneOf } from '#lib/common/dates.ts';
	import type { Repeating } from '#lib/recurring/include.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { everyText } from '#lib/recurring/repeat-text.ts';
	import Arrow from '../ui/Arrow.svelte';
	import Icon from '../ui/Icon.svelte';

	let { last }: { last: Repeating } = $props();
</script>

<div class="list">
	<a class="row" href="{resolve('/groups/[id]/expenses/[expenseId]', { id: last.groupId, expenseId: last.id })}?last">
		<span class="tile"><Icon name="repeat" /></span>
		<span class="grow">
			{m.expense_repeats_every({ every: everyText(last.repeat) })}<span class="sub go">{m.expense_go_last({ which: theOneOf(last.date) })}</span>
		</span>
		<Arrow go />
	</a>
</div>

<style>
	.go {
		color: var(--brand);
		font-weight: 650;
	}
</style>
