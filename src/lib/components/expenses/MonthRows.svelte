<!-- A month's expenses and payments, inside a list. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { askDeleteExpense, askDeletePayment } from '#lib/expenses/ask-delete.ts';
	import type { Expense, Group } from '#lib/db.ts';
	import { arrive, makeRoom } from '#lib/ui/motion.ts';
	import type { Movement } from '#lib/expenses/movements.ts';
	import { tryTo } from '#lib/ui/try-to.ts';
	import ExpenseRow from './ExpenseRow.svelte';
	import PaymentRow from '../money/PaymentRow.svelte';
	import SwipeRow from '../ui/SwipeRow.svelte';

	interface Props {
		group: Group;
		/** The month's. */
		entries: Movement[];
		/** All of the group's: deleting a repeating one depends on the others. */
		expenses: Expense[];
		/** Whether a search is on, and the words that get highlighted. */
		searching?: boolean;
		words?: string[];
	}
	let { group, entries, expenses, searching = false, words = [] }: Props = $props();

	/** Asks the same as each screen's delete button. */
	async function remove({ kind, id }: Movement) {
		if (kind === 'payments') return tryTo(() => askDeletePayment(id));
		const expense = expenses.find((e) => e.id === id);
		if (expense) await tryTo(() => askDeleteExpense(expense, expenses));
	}
</script>

{#each entries as entry (entry.id)}
	<li transition:makeRoom={{ still: searching }} {@attach arrive(entry.id)}>
		<SwipeRow ondelete={group.archivedAt ? undefined : () => remove(entry)}>
			{#if entry.kind === 'expenses'}
				<ExpenseRow {entry} groupId={group.id} currency={group.currency} {words} />
			{:else}
				<PaymentRow
					{entry}
					currency={group.currency}
					href={group.archivedAt ? undefined : resolve('/groups/[id]/payments/[paymentId]', { id: group.id, paymentId: entry.id })}
				/>
			{/if}
		</SwipeRow>
	</li>
{/each}
