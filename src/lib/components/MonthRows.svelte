<!-- Los gastos y pagos de un mes, dentro de una lista. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { askDeleteExpense, askDeletePayment } from '#lib/ask-delete.ts';
	import type { Expense, Group } from '#lib/db.ts';
	import { arrive, makeRoom } from '#lib/motion.ts';
	import type { Movement } from '#lib/movements.ts';
	import { tryTo } from '#lib/try-to.ts';
	import ExpenseRow from './ExpenseRow.svelte';
	import PaymentRow from './PaymentRow.svelte';
	import SwipeRow from './SwipeRow.svelte';

	interface Props {
		group: Group;
		/** Los del mes. */
		entries: Movement[];
		/** Todos los del grupo: eliminar uno que se repite depende de los demás. */
		expenses: Expense[];
		/** Si se está buscando, y las palabras que se señalan. */
		searching?: boolean;
		words?: string[];
	}
	let { group, entries, expenses, searching = false, words = [] }: Props = $props();

	/** Pregunta lo mismo que el botón de borrar de cada pantalla. */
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
				<ExpenseRow {entry} groupId={group.id} currency={group.currency} {searching} {words} />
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
