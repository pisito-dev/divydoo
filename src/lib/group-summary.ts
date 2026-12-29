import { totalOf, type Paid } from './balances';
import { today } from './dates';
import type { Expense, Group, Payment } from './db';
import { formatMoney } from './money';

/** 2026-12-29 -> 29/12/2026 */
const fullDate = (date: string) => date.split('-').reverse().join('/');

interface Accounts {
	group: Group;
	expenses: Expense[];
	payments: Payment[];
	debts: Paid[];
	nameOf: (id: string) => string;
	/** Con la lista de gastos y pagos. */
	detailed: boolean;
}

/** Las cuentas del grupo en texto, para mandarlas por un chat. Lo primero, quién paga a quién. */
export function groupSummary({ group, expenses, payments, debts, nameOf, detailed }: Accounts): string {
	const money = (amount: number) => formatMoney(amount, group.currency);
	const spent = expenses.reduce((sum, expense) => sum + totalOf(expense.splits), 0);
	// Del más nuevo al más antiguo, como en la app.
	const movements = [
		...expenses.map((e) => ({
			...e,
			text: `${e.title || 'Gasto'}, ${money(totalOf(e.splits))} (pagó ${nameOf(e.paidBy)})`
		})),
		...payments.map((p) => ({ ...p, text: `${nameOf(p.from)} pagó ${money(p.amount)} a ${nameOf(p.to)}` }))
	].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
	return [
		group.name,
		// En un chat se lee más tarde: así se sabe de cuándo son las cuentas.
		`Cuentas a ${fullDate(today())}`,
		'',
		...(debts.length
			? ['Para quedar en paz:', ...debts.map((d) => `${nameOf(d.from)} paga ${money(d.amount)} a ${nameOf(d.to)}`)]
			: ['Estáis en paz']),
		'',
		`Gastado: ${money(spent)}`,
		...(detailed ? movements.map(({ date, text }) => `${fullDate(date)} · ${text}`) : [])
	].join('\n');
}
