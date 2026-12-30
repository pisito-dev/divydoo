import type { Paid } from '../balances';
import type { Group, Payment } from '../db';
import { db, childOf } from './base';

export type PaymentInput = Pick<Payment, 'from' | 'to' | 'amount' | 'date'>;

/** Apunta varios pagos a la vez: o todos, o ninguno. Devuelve sus ids. */
export async function addPayments(group: Group, inputs: PaymentInput[]): Promise<string[]> {
	const payments = inputs.map((input) => ({ ...input, ...childOf(group), currency: group.currency }));
	await db.transaction('rw', db.payments, () => db.payments.bulkAdd(payments));
	return payments.map((payment) => payment.id);
}
export const addPayment = async (group: Group, input: PaymentInput) => (await addPayments(group, [input]))[0];

/**
 * Salda deudas, una o varias. El id sale de la deuda y de cuántos pagos había entre los dos: si dos personas
 * lo pulsan sin conexión, es el mismo pago y no se apunta dos veces.
 */
export const settleDebts = (group: Group, debts: Paid[], date: string) =>
	db.transaction('rw', db.payments, async () => {
		const known = await db.payments.where({ groupId: group.id }).toArray();
		const rows = debts.map(({ from, to, amount }) => {
			const pair = [from, to].sort().join('~');
			let count = known.filter((p) => [p.from, p.to].sort().join('~') === pair).length;
			const idOf = () => `${from}~${to}~${amount}~${count}`;
			while (known.some((p) => p.id === idOf())) count++; // si se borró uno anterior
			return { ...childOf(group), id: idOf(), from, to, amount, date, currency: group.currency };
		});
		// Con `put`, el servidor se queda con uno en vez de rechazar el segundo.
		await db.payments.bulkPut(rows);
		return rows.map((row) => row.id);
	});

/** Solo lo que ha cambiado respecto a como estaba al abrirlo, como en `updateExpense`. */
export function updatePayment(id: string, { from, to, amount, date }: PaymentInput, before: Payment) {
	return db.payments.update(id, {
		...(from !== before.from || to !== before.to ? { from, to } : {}),
		...(amount !== before.amount ? { amount } : {}),
		...(date !== before.date ? { date } : {})
	});
}
export const deletePayment = (id: string) => db.payments.delete(id);
export const deletePayments = (ids: string[]) => db.payments.bulkDelete(ids);
