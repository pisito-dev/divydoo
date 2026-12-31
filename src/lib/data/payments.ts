import type { Paid } from '../balances';
import type { Group, Payment } from '../db';
import { db, childOf } from './base';

export type PaymentInput = Pick<Payment, 'from' | 'to' | 'amount' | 'date'>;

/** Records several payments at once: all of them, or none. Returns their ids. */
export async function addPayments(group: Group, inputs: PaymentInput[]): Promise<string[]> {
	const payments = inputs.map((input) => ({ ...input, ...childOf(group), currency: group.currency }));
	await db.transaction('rw', db.payments, () => db.payments.bulkAdd(payments));
	return payments.map((payment) => payment.id);
}
export const addPayment = async (group: Group, input: PaymentInput) => (await addPayments(group, [input]))[0];

/** Who it's between, no matter who pays whom. */
const pairOf = ({ from, to }: Pick<Paid, 'from' | 'to'>) => [from, to].sort().join('~');

/**
 * Settles debts, one or several. The id comes from the debt and from how many payments there were between the two:
 * if two people press it offline, it's the same payment and isn't recorded twice.
 */
export const settleDebts = (group: Group, debts: Paid[], date: string) =>
	db.transaction('rw', db.payments, async () => {
		const known = await db.payments.where({ groupId: group.id }).toArray();
		const idOf = (debt: Paid) => {
			let turn = known.filter((payment) => pairOf(payment) === pairOf(debt)).length;
			const id = () => `${debt.from}~${debt.to}~${debt.amount}~${turn}`;
			while (known.some((payment) => payment.id === id())) turn++; // if an earlier one was deleted
			return id();
		};
		const rows = debts.map((debt) => ({ ...debt, ...childOf(group), id: idOf(debt), date, currency: group.currency }));
		// With `put`, the server keeps one instead of rejecting the second.
		await db.payments.bulkPut(rows);
		return rows.map((row) => row.id);
	});

/** Only what has changed compared to how it was when opened, as in `updateExpense`. */
export function updatePayment(id: string, { from, to, amount, date }: PaymentInput, before: Payment) {
	return db.payments.update(id, {
		...(from !== before.from || to !== before.to ? { from, to } : {}),
		...(amount !== before.amount ? { amount } : {}),
		...(date !== before.date ? { date } : {})
	});
}

export const deletePayment = (id: string) => db.payments.delete(id);
export const deletePayments = (ids: string[]) => db.payments.bulkDelete(ids);
