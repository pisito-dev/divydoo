import type { Paid } from '../money/balances';
import type { Group, Payment } from '../db';
import { db, childOf } from './base';

/** What you write in the form. */
export type PaymentInput = Pick<Payment, 'from' | 'to' | 'amount' | 'date'>;

export const addPayment = (group: Group, input: PaymentInput) =>
	db.payments.add({ ...input, ...childOf(group), currency: group.currency });

/** Saves only what you have changed, for the same reason as `updateExpense`. */
export function updatePayment(id: string, input: PaymentInput, before: Payment) {
	const { from, to, amount, date } = input;
	const changes: Partial<PaymentInput> = {};
	// Who pays and who gets paid go together: otherwise, someone could end up paying themselves.
	if (from !== before.from || to !== before.to) Object.assign(changes, { from, to });
	if (amount !== before.amount) changes.amount = amount;
	if (date !== before.date) changes.date = date;
	return db.payments.update(id, changes);
}

export const deletePayment = (id: string) => db.payments.delete(id);
export const deletePayments = (ids: string[]) => db.payments.bulkDelete(ids);

/** Records a payment for each debt. Returns their ids, to be able to undo it. */
export const settleDebts = (group: Group, debts: Paid[], date: string) =>
	db.transaction('rw', db.payments, async () => {
		const earlier = await db.payments.where({ groupId: group.id }).toArray();
		const payments = debts.map((debt) => ({
			...debt,
			...childOf(group),
			id: settlementId(debt, earlier),
			date,
			currency: group.currency
		}));
		// `put` and not `add`: if the other person has already settled it, it's the same payment and not an error.
		await db.payments.bulkPut(payments);
		return payments.map((payment) => payment.id);
	});

/**
 * If you and Mati settle the same debt at the same time, each on your phone, it has to be recorded once. That's why
 * the id isn't random: both phones work out the same one, and it ends up being the same payment.
 *
 * The number at the end tells apart two equal debts settled on different days: `alba~mati~2000~0`, `alba~mati~2000~1`.
 */
function settlementId({ from, to, amount }: Paid, earlier: Payment[]) {
	const idWith = (number: number) => `${from}~${to}~${amount}~${number}`;
	const isTaken = (id: string) => earlier.some((payment) => payment.id === id);

	let number = earlier.filter((payment) => isBetween(payment, from, to)).length;
	while (isTaken(idWith(number))) number++;
	return idWith(number);
}

/** Whether it's a payment between these two, no matter who paid. */
const isBetween = (payment: Payment, one: string, other: string) =>
	(payment.from === one && payment.to === other) || (payment.from === other && payment.to === one);
