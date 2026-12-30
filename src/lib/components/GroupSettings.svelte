<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Paid } from '#lib/balances.ts';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { currencyOf } from '#lib/currencies.ts';
	import { deleteGroup, leaveGroup, renameGroup, setArchived, setCurrency, setGroupLook } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { focusField } from '#lib/focus.ts';
	import { MAX_GROUP_NAME } from '#lib/limits.ts';
	import { groupLook } from '#lib/look.ts';
	import { formatMoney } from '#lib/money.ts';
	import { push } from '#lib/push.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { tryTo } from '#lib/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import CurrencyDialog from './CurrencyDialog.svelte';
	import FieldError from './FieldError.svelte';
	import Icon from './Icon.svelte';
	import LookPicker from './LookPicker.svelte';

	interface Props {
		group: Group;
		admin: boolean;
		/** Quien creó el grupo. */
		owner: boolean;
		me?: Person;
		/** Tu saldo en el grupo. */
		balance: number;
		expenses: Expense[];
		payments: Payment[];
		debts: Paid[];
		nameOf: (personId: string) => string;
	}
	let { group, admin, owner, me, balance, expenses, payments, debts, nameOf }: Props = $props();

	let renaming = $state(false);
	let name = $state('');
	/** Lo que se está eligiendo. Vacío, el selector está cerrado. */
	let look = $state<ReturnType<typeof groupLook>>();
	let choosingCurrency = $state(false);
	const currency = $derived(currencyOf(group.currency));
	const empty = $derived(!expenses.length && !payments.length);
	let message = $state('');
	let leaveError = $state('');

	async function remove() {
		const yes = await confirmAction({
			title: m.delete_title({ title: group.name }),
			text: debts.length ? m.group_delete_text_debts() : m.group_delete_text(),
			action: m.group_delete()
		});
		if (!yes) return;
		try {
			await deleteGroup(group.id);
			await goto(resolve('/'), { replace: true });
		} catch (cause) {
			message = m.error_delete({ reason: reasonOf(cause) });
		}
	}

	async function leave() {
		leaveError = '';
		const amount = formatMoney(Math.abs(balance), group.currency);
		// Archivado no se puede saldar nada: se avisa, pero no se deja a nadie atrapado.
		if (balance && !group.archivedAt) {
			leaveError = balance > 0 ? m.group_leave_first_owed({ amount }) : m.group_leave_first_owes({ amount });
			return;
		}
		const pending = balance > 0 ? m.group_leave_text_owed({ amount }) : m.group_leave_text_owes({ amount });
		const yes = await confirmAction({
			title: m.group_leave_title({ group: group.name }),
			text: balance ? pending : m.group_leave_text(),
			action: m.group_leave()
		});
		if (!yes) return;
		try {
			await leaveGroup(group, me);
			await goto(resolve('/'), { replace: true });
		} catch (cause) {
			leaveError = m.group_leave_failed({ reason: reasonOf(cause) });
		}
	}

	function openRename() {
		name = group.name;
		renaming = true;
		focusField('group-name');
	}

	async function rename(event: SubmitEvent) {
		event.preventDefault();
		if (!name.trim()) return focusField('group-name');
		message = '';
		try {
			await renameGroup(group, name.trim());
			renaming = false;
		} catch (cause) {
			message = m.error_save({ reason: reasonOf(cause) });
		}
	}

	async function saveLook(event: SubmitEvent) {
		event.preventDefault();
		if (!look) return;
		message = '';
		try {
			await setGroupLook(group, look);
			look = undefined;
		} catch (cause) {
			message = m.error_save({ reason: reasonOf(cause) });
		}
	}

	async function changeCurrency(code: string) {
		choosingCurrency = false;
		message = '';
		await tryTo(async () => {
			if (!(await setCurrency(group.id, code))) message = m.settings_currency_late();
		});
	}

	async function archive() {
		const { id } = group;
		if (debts.length) {
			const yes = await confirmAction({
				title: m.archive_title(),
				text: m.archive_text(),
				lines: debts.map((d) => m.debt_owes({ from: nameOf(d.from), amount: formatMoney(d.amount, group.currency), to: nameOf(d.to) })),
				action: m.archive_action(),
				danger: false
			});
			if (!yes) return;
		}
		if (await tryTo(() => setArchived(id, true))) toast.show(m.group_archived(), () => setArchived(id, false));
	}
</script>

{#snippet money(fixed = false)}
	<span class="tile"><Icon name="coins" /></span>
	<span class="grow">{m.currency()}<span class="small muted note">{fixed ? m.settings_currency_fixed({ currency: currency.name }) : currency.name}</span></span>
{/snippet}

<h2>{m.settings_group()}</h2>
<ul class="list">
	{#if admin && !group.archivedAt}
		<li>
			<button class="row" aria-expanded={renaming} onclick={() => (renaming ? (renaming = false) : openRename())}>
				<span class="tile"><Icon name="pencil" /></span>
				<span class="grow">{m.settings_rename()}</span>
				<span class={['arrow', 'muted', { open: renaming }]}><Icon name="chevron-right" /></span>
			</button>
			{#if renaming}
				<form class="panel" novalidate onsubmit={rename}>
					<div class="field">
						<label for="group-name">{m.group_name()}</label>
						<div class="inline">
							<input id="group-name" maxlength={MAX_GROUP_NAME} autocomplete="off" aria-invalid={!name.trim()} aria-describedby="group-name-error" bind:value={name} />
							<button disabled={name.trim() === group.name}>{m.action_save()}</button>
						</div>
						<FieldError id="group-name-error" text={name.trim() ? '' : m.group_name_missing()} />
					</div>
				</form>
			{/if}
		</li>
		<li>
			<button class="row" aria-expanded={Boolean(look)} onclick={() => (look = look ? undefined : { ...groupLook(group) })}>
				<span class="tile"><Icon name="palette" /></span>
				<span class="grow">{m.settings_look()}</span>
				<span class={['arrow', 'muted', { open: Boolean(look) }]}><Icon name="chevron-right" /></span>
			</button>
			{#if look}
				<form class="panel" aria-label={m.group_look()} onsubmit={saveLook}>
					<LookPicker bind:icon={look.icon} bind:color={look.color} />
					<div class="actions end">
						<button class="primary">{m.action_save()}</button>
					</div>
				</form>
			{/if}
		</li>
	{/if}
	<li>
		{#if admin && !group.archivedAt && empty}
			<button class="row" aria-haspopup="dialog" onclick={() => (choosingCurrency = true)}>
				{@render money()}
				<span class="muted"><Icon name="chevron-right" /></span>
			</button>
		{:else}
			<div class="row">{@render money(admin && !group.archivedAt)}</div>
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
	{#if admin && !group.archivedAt}
		<li>
			<button class="row" onclick={archive}>
				<span class="tile"><Icon name="archive" /></span>
				<span class="grow">{m.settings_archive()}</span>
			</button>
		</li>
	{/if}
</ul>
<p role="status">{message}</p>
{#if choosingCurrency}
	<CurrencyDialog value={group.currency} onchoose={changeCurrency} onclose={() => (choosingCurrency = false)} />
{/if}
{#if owner}
	<button class="link error delete" onclick={remove}>{m.group_delete()}</button>
{:else}
	<button class="link error delete" onclick={leave}>{m.group_leave()}</button>
	{#if leaveError}<p class="error small leave-error" role="alert">{leaveError}</p>{/if}
{/if}

<style>
	form {
		margin: 0;
		gap: 0.8rem;
	}
	.list form.panel {
		padding-top: 0.2rem;
	}
	label.row {
		font-weight: 400;
	}
	.note {
		display: block;
	}
	.leave-error {
		text-align: center;
	}
	.delete {
		display: flex;
		margin: 1rem auto 0;
	}
</style>
