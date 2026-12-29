import { confirmAction, confirmChoice } from './confirm.svelte.ts';
import { deleteExpense, deleteOnlyThis, deletePayment, previousInSeries } from './data';
import type { Expense } from './db';

/** Las dos preguntan y eliminan. Devuelven false si se cancela. */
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

export async function askDeletePayment(id: string): Promise<boolean> {
	const yes = await confirmAction({
		title: '¿Eliminar este pago?',
		text: 'Se eliminará para todo el grupo y la deuda volverá a aparecer. No se puede deshacer.',
		action: 'Eliminar pago'
	});
	if (yes) await deletePayment(id);
	return yes;
}
