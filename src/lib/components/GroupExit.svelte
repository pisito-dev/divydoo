<!-- Settings: whoever created the group can delete it; everyone else can leave it. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { confirmAction } from '#lib/confirm.svelte.ts';
	import { deleteGroup, leaveGroup } from '#lib/data.ts';
	import type { Group, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/errors.ts';
	import { formatMoney } from '#lib/money.ts';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		group: Group;
		/** Whoever created the group. */
		owner: boolean;
		me?: Person;
		/** Your balance in the group. */
		balance: number;
		/** Whether someone else loses something when it's deleted: then it's done on its own screen. */
		shared: boolean;
	}
	let { group, owner, me, balance, shared }: Props = $props();

	let failure = $state('');

	async function remove() {
		failure = '';
		if (shared) return goto(resolve('/groups/[id]/delete', { id: group.id }));
		const yes = await confirmAction({
			title: m.delete_title({ title: group.name }),
			text: m.group_delete_text(),
			action: m.group_delete()
		});
		if (yes) await exit(() => deleteGroup(group.id), m.error_delete);
	}

	async function leave() {
		failure = '';
		const amount = formatMoney(Math.abs(balance), group.currency);
		// Nothing can be settled in an archived group: it warns, but doesn't leave anyone trapped.
		if (balance && !group.archivedAt) {
			failure = (balance > 0 ? m.group_leave_first_owed : m.group_leave_first_owes)({ amount });
			return;
		}
		const pending = balance > 0 ? m.group_leave_text_owed : m.group_leave_text_owes;
		const yes = await confirmAction({
			title: m.group_leave_title({ group: group.name }),
			text: balance ? pending({ amount }) : m.group_leave_text(),
			action: m.group_leave()
		});
		if (yes) await exit(() => leaveGroup(group, me), m.group_leave_failed);
	}

	async function exit(task: () => Promise<unknown>, explain: (data: { reason: string }) => string) {
		try {
			await task();
			await goto(resolve('/'), { replace: true });
		} catch (cause) {
			failure = explain({ reason: reasonOf(cause) });
		}
	}
</script>

<button class="link error" onclick={owner ? remove : leave}>{owner ? m.group_delete() : m.group_leave()}</button>
{#if failure}<p class="error small" role="alert">{failure}</p>{/if}

<style>
	button {
		display: flex;
		margin: 1rem auto 0;
	}
	p {
		text-align: center;
	}
</style>
