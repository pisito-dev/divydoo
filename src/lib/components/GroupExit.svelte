<!-- Settings: whoever created the group can delete it; everyone else can leave it. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { confirmAction } from '#lib/ui/confirm.svelte.ts';
	import { leaveGroup } from '#lib/data.ts';
	import type { Group, Person } from '#lib/db.ts';
	import { reasonOf } from '#lib/common/errors.ts';
	import { formatMoney } from '#lib/money/money.ts';
	import { m } from '#lib/paraglide/messages.js';

	interface Props {
		group: Group;
		/** Whoever created the group. */
		owner: boolean;
		me?: Person;
		/** Your balance in the group. */
		balance: number;
	}
	let { group, owner, me, balance }: Props = $props();

	let failure = $state('');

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
		if (!yes) return;
		try {
			await leaveGroup(group, me);
			await goto(resolve('/'), { replace: true });
		} catch (cause) {
			failure = m.group_leave_failed({ reason: reasonOf(cause) });
		}
	}
</script>

{#if owner}
	<a class="button link error" href={resolve('/groups/[id]/delete', { id: group.id })}>{m.group_delete()}</a>
{:else}
	<button class="link error" onclick={leave}>{m.group_leave()}</button>
{/if}
{#if failure}<p class="error small" role="alert">{failure}</p>{/if}

<style>
	.link {
		display: flex;
		margin: 1rem auto 0;
	}
	p {
		text-align: center;
	}
</style>
