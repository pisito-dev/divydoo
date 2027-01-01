import { m } from '../paraglide/messages.js';
import { confirmAction, confirmChoice } from '../ui/confirm.svelte';
import { deleteExpense, deleteOnlyThis, deletePayment, previousInSeries } from '../data';
import type { Expense } from '../db';

/** Both ask and delete. They return false if cancelled. */
export async function askDeleteExpense(expense: Expense, expenses: Expense[]): Promise<boolean> {
	const question = {
		title: expense.title ? m.delete_title({ title: expense.title }) : m.delete_expense_untitled(),
		text: m.delete_expense_text(),
		action: m.delete_expense()
	};
	// With no other in the series, nobody is left to go on repeating: everything is deleted.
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
