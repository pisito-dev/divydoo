<!-- Row that sends the group's accounts over a chat. It asks first whether to include the expenses. -->
<script lang="ts">
	import type { Paid } from '#lib/money/balances.ts';
	import type { Expense, Group, Payment } from '#lib/db.ts';
	import { accountsText } from '#lib/groups/accounts-text.ts';
	import { shareOut } from '#lib/device/share-out.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import UnfoldRow from '../ui/UnfoldRow.svelte';

	interface Props {
		group: Group;
		expenses: Expense[];
		payments: Payment[];
		debts: Paid[];
		nameOf: (personId: string) => string;
	}
	let { group, expenses, payments, debts, nameOf }: Props = $props();

	let open = $state(false);

	function share(detailed: boolean) {
		open = false;
		const text = accountsText({ group, expenses, payments, debts, nameOf, detailed });
		return shareOut({ title: group.name, text }, m.share_copied());
	}
</script>

{#snippet option(title: string, text: string, detailed: boolean)}
	<li>
		<button class="row" onclick={() => share(detailed)}>
			<span class="grow">{title}<span class="sub">{text}</span></span>
			<Arrow go />
		</button>
	</li>
{/snippet}

<UnfoldRow icon="share" label={m.share_accounts()} bind:open>
	<ul class="options">
		{@render option(m.share_summary(), m.share_summary_text(), false)}
		{@render option(m.share_detailed(), m.share_detailed_text(), true)}
	</ul>
</UnfoldRow>
