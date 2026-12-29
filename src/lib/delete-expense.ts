import { confirmAction, confirmChoice } from './confirm.svelte.ts';
import { deleteExpense, deleteOnlyThis, previousInSeries } from './data';
import type { Expense } from './db';

/** Pregunta y elimina. Devuelve false si se cancela. */
export async function askDeleteExpense(expense: Expense, expenses: Expense[]): Promise<boolean> {
	const question = {
		title: `¿Eliminar ${expense.title || 'este gasto'}?`,
		text: 'Se eliminará para todo el grupo y cambiarán las cuentas. No se puede deshacer.',
		action: 'Eliminar gasto'
	};
	// Sin otro en la serie no hay quien siga repitiéndose: se elimina todo.
	if (expense.repeat && previousInSeries(expense, expenses)) {
		const what = await confirmChoice({
			...question,
			choice: {
				label: 'Este gasto se repite',
				options: [
					{ value: 'one', label: 'Eliminar solo este' },
					{ value: 'all', label: 'Este, y que no se repita más' }
				]
			}
		});
		if (!what) return false;
		await (what === 'one' ? deleteOnlyThis(expense) : deleteExpense(expense.id));
		return true;
	}
	if (expense.repeat) question.text = `Dejará de repetirse. ${question.text}`;
	if (!(await confirmAction(question))) return false;
	await deleteExpense(expense.id);
	return true;
}
