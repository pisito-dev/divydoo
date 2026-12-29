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

export const updatePayment = (id: string, input: PaymentInput) => db.payments.update(id, { ...input });
export const deletePayment = (id: string) => db.payments.delete(id);
export const deletePayments = (ids: string[]) => db.payments.bulkDelete(ids);
