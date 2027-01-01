<script lang="ts">
	import { askArchive } from '#lib/groups/ask-archive.ts';
	import type { Paid } from '#lib/money/balances.ts';
	import { currencyOf } from '#lib/money/currencies.ts';
	import { setCurrency } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { push } from '#lib/device/push.svelte.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { tryTo } from '#lib/ui/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Arrow from '../ui/Arrow.svelte';
	import CurrencyDialog from '../money/CurrencyDialog.svelte';
	import GroupExit from './GroupExit.svelte';
	import GroupLookForm from './GroupLookForm.svelte';
	import Icon from '../ui/Icon.svelte';
	import RenameGroup from './RenameGroup.svelte';
	import UnfoldRow from '../ui/UnfoldRow.svelte';

	interface Props {
		group: Group;
		admin: boolean;
		/** Whoever created the group. */
		owner: boolean;
		me?: Person;
		people: Person[];
		/** Your balance in the group. */
		balance: number;
		expenses: Expense[];
		payments: Payment[];
		debts: Paid[];
		nameOf: (personId: string) => string;
	}
	let { group, admin, owner, me, people, balance, expenses, payments, debts, nameOf }: Props = $props();

	let renaming = $state(false);
	let choosingLook = $state(false);
	let choosingCurrency = $state(false);
	const currency = $derived(currencyOf(group.currency));
	const empty = $derived(!expenses.length && !payments.length);
	const editable = $derived(admin && !group.archivedAt);

	async function changeCurrency(code: string) {
		choosingCurrency = false;
		await tryTo(async () => {
			if (!(await setCurrency(group.id, code))) toast.show(m.settings_currency_late());
		});
	}
</script>

{#snippet money(fixed = false)}
	<span class="tile"><Icon name="coins" /></span>
	<span class="grow">{m.currency()}<span class="small muted note">{fixed ? m.settings_currency_fixed({ currency: currency.name }) : currency.name}</span></span>
{/snippet}

<h2>{m.settings_group()}</h2>
<ul class="list">
	{#if editable}
		<li>
			<UnfoldRow icon="pencil" label={m.settings_rename()} bind:open={renaming}>
				<RenameGroup {group} ondone={() => (renaming = false)} />
			</UnfoldRow>
		</li>
		<li>
			<UnfoldRow icon="palette" label={m.settings_look()} bind:open={choosingLook}>
				<GroupLookForm {group} ondone={() => (choosingLook = false)} />
			</UnfoldRow>
		</li>
	{/if}
	<li>
		{#if editable && empty}
			<button class="row" aria-haspopup="dialog" onclick={() => (choosingCurrency = true)}>
				{@render money()}
				<Arrow go />
			</button>
		{:else}
			<div class="row">{@render money(editable)}</div>
		{/if}
	</li>
	{#if push.on && !group.archivedAt}
		<li>
			<label class="row">
				<span class="tile"><Icon name="bell" /></span>
				<span class="grow">{m.push_group()}</span>
				<input class="switch" type="checkbox" role="switch" bind:checked={() => push.hears(group.id), (yes) => void tryTo(() => push.hear(group.id, yes))} />
			</label>
		</li>
	{/if}
	{#if editable}
		<li>
			<button class="row" onclick={() => askArchive(group, debts, nameOf)}>
				<span class="tile"><Icon name="archive" /></span>
				<span class="grow">{m.settings_archive()}</span>
			</button>
		</li>
	{/if}
</ul>
{#if choosingCurrency}
	<CurrencyDialog value={group.currency} onchoose={changeCurrency} onclose={() => (choosingCurrency = false)} />
{/if}
<GroupExit {group} {owner} {me} {balance} />

<style>
	label.row {
		font-weight: 400;
	}
	.note {
		display: block;
	}
</style>
