import { m } from './paraglide/messages.js';
import { confirmAction, confirmChoice } from './confirm.svelte.ts';
import { deleteExpense, deleteOnlyThis, deletePayment, previousInSeries } from './data';
import type { Expense } from './db';

/** Las dos preguntan y eliminan. Devuelven false si se cancela. */
export async function askDeleteExpense(expense: Expense, expenses: Expense[]): Promise<boolean> {
	const question = {
		title: expense.title ? m.delete_expense_title({ title: expense.title }) : m.delete_expense_untitled(),
		text: m.delete_expense_text(),
		action: m.delete_expense()
	};
	// Sin otro en la serie no hay quien siga repitiéndose: se elimina todo.
	if (expense.repeat && previousInSeries(expense, expenses)) {
		const what = await confirmChoice({
			...question,
			choice: {
				label: m.delete_expense_repeats(),
				options: [
					{ value: 'one', label: m.delete_expense_one() },
					{ value: 'all', label: m.delete_expense_all() }
				]
			}
		});
		if (!what) return false;
		await (what === 'one' ? deleteOnlyThis(expense) : deleteExpense(expense.id));
		return true;
	}
	if (expense.repeat) question.text = m.delete_expense_text_repeats();
	if (!(await confirmAction(question))) return false;
	await deleteExpense(expense.id);
	return true;
}

export async function askDeletePayment(id: string): Promise<boolean> {
	const yes = await confirmAction({
		title: m.delete_payment_title(),
		text: m.delete_payment_text(),
		action: m.delete_payment()
	});
	if (yes) await deletePayment(id);
	return yes;
}
