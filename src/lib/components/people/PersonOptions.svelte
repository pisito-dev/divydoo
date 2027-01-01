<!-- What an admin can do with someone in the group: shows when their row unfolds. -->
<script lang="ts">
	import { confirmAction } from '#lib/ui/confirm.svelte.ts';
	import { removePerson, revoke, setAdmin, syncEnabled } from '#lib/data.ts';
	import type { Expense, Group, Payment, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/common/errors.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { hasHistory } from '#lib/people/people.ts';
	import type { roleOf } from '#lib/people/roles.ts';
	import { tryTo } from '#lib/ui/try-to.ts';
	import { m } from '#lib/paraglide/messages.js';
	import Icon from '../ui/Icon.svelte';
	import InvitePerson from './InvitePerson.svelte';
	import RenamePerson from './RenamePerson.svelte';

	interface Props {
		person: Person;
		role: ReturnType<typeof roleOf>;
		/** Your own row: you can only change your name. */
		isMe: boolean;
		group: Group;
		people: Person[];
		/** Whether you created the group. */
		owner: boolean;
		balance: number;
		expenses: Expense[];
		payments: Payment[];
		onclose: () => void;
	}
	let { person, role, isMe, group, people, owner, balance, expenses, payments, onclose }: Props = $props();

	let failure = $state('');

	/** Whoever created the group can't be removed, and an admin can only be removed by the creator. */
	const removable = $derived(!isMe && !role.creator && (owner || !role.admin));
	const invited = $derived(Boolean(syncEnabled && person.email && !role.entered));
	/** Otherwise, whoever is removed could get back in with the link. */
	const linkNote = $derived(group.inviteCode ? ` ${m.remove_link_note()}` : '');

	async function toggleAdmin() {
		if (role.admin) return tryTo(() => setAdmin(group, person, false));
		const yes = await confirmAction({
			title: m.admin_title({ name: person.name }),
			text: m.admin_text(),
			action: m.admin_action(),
			danger: false
		});
		if (yes) await tryTo(() => setAdmin(group, person, true));
	}

	/** To correct a mistyped email. Someone who has already joined only gets out by being removed. */
	async function cancelInvitation() {
		const yes = await confirmAction({
			title: m.cancel_invite_title({ name: person.name }),
			text: m.cancel_invite_text({ email: person.email ?? '' }) + linkNote,
			action: m.person_cancel_invite()
		});
		if (yes) await tryTo(() => revoke(group, person));
	}

	async function remove() {
		failure = '';
		if (balance) {
			const amount = formatMoney(Math.abs(balance), group.currency);
			failure = (balance > 0 ? m.remove_owed : m.remove_owes)({ name: person.name, amount });
			return;
		}
		const what = hasHistory(person.id, expenses, payments)
			? m.remove_text_history()
			: m.remove_text();
		const yes = await confirmAction({
			title: m.remove_title({ name: person.name }),
			text: what + (person.email ? linkNote : ''),
			action: m.action_delete()
		});
		if (!yes) return;
		try {
			await removePerson(group, person);
			onclose();
		} catch (cause) {
			failure = m.error_delete({ reason: reasonOf(cause) });
		}
	}
</script>

<RenamePerson {person} {people} ondone={onclose} />
{#if removable}
	{#if syncEnabled && !person.email}<InvitePerson {person} {group} {people} ondone={onclose} />{/if}
	{#if invited}<p class="small muted sent">{m.person_invited_with({ email: person.email ?? '' })}</p>{/if}
	{#if syncEnabled && ((owner && role.member) || invited)}
		<ul class="options">
			{#if owner && role.member}
				<li>
					<label class="row admin">
						<Icon name="shield" />
						<span class="grow">{m.person_is_admin()}<span class="sub">{m.person_is_admin_text()}</span></span>
						<!-- Checked when the permissions change, not on tapping: it asks first. -->
						<input
							class="switch"
							type="checkbox"
							role="switch"
							checked={role.admin}
							onclick={(event) => {
								event.preventDefault();
								void toggleAdmin();
							}}
						/>
					</label>
				</li>
			{/if}
			{#if invited}
				<li>
					<button class="row" onclick={cancelInvitation}>
						<Icon name="ban" />
						<span class="grow">{m.person_cancel_invite()}</span>
					</button>
				</li>
			{/if}
		</ul>
	{/if}
	<button class="link error delete" onclick={remove}>{m.person_remove()}</button>
	{#if failure}<p class="error small removal" role="alert">{failure}</p>{/if}
{/if}

<style>
	.sent {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
		overflow-wrap: anywhere;
	}
	.admin {
		font-weight: 400; /* it's a label, but it looks like the other rows */
		cursor: pointer;
	}
	.admin .sub {
		font-weight: 400;
	}
	.delete {
		display: flex;
		margin: 0 auto 0.5rem;
	}
	.removal {
		margin: 0;
		padding: 0 0.82rem 0.8rem;
		text-align: center;
	}
</style>
