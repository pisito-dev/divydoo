import { m } from '../paraglide/messages.js';
import { spentIn, totalOf, type Paid } from '../money/balances';
import { today } from '../common/dates';
import type { Expense, Group, Payment } from '../db';
import { locale } from '../common/locale.svelte';
import { formatMoney } from '../money/money';

/** 2026-12-29 -> 29/12/2026 */
const fullDate = (date: string) => new Date(`${date}T12:00`).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });

interface Accounts {
	group: Group;
	expenses: Expense[];
	payments: Payment[];
	debts: Paid[];
	nameOf: (id: string) => string;
	/** With the list of expenses and payments. */
	detailed: boolean;
}

/** The group's accounts as text, to send them over a chat. First of all, who pays whom. */
export function accountsText({ group, expenses, payments, debts, nameOf, detailed }: Accounts): string {
	const money = (amount: number) => formatMoney(amount, group.currency);
	const spent = spentIn(expenses);
	// Newest first, as in the app.
	const movements = [
		...expenses.map((e) => ({
			...e,
			text: m.shared_expense({ title: e.title || m.expense_untitled(), amount: money(totalOf(e.splits)), name: nameOf(e.paidBy) })
		})),
		...payments.map((p) => ({ ...p, text: m.shared_payment({ from: nameOf(p.from), amount: money(p.amount), to: nameOf(p.to) }) }))
	].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
	return [
		group.name,
		// A chat gets read later: this way it's clear when the accounts are from.
		m.shared_date({ date: fullDate(today()) }),
		'',
		...(debts.length
			? [m.shared_debts(), ...debts.map((d) => m.debt_pays({ from: nameOf(d.from), amount: money(d.amount), to: nameOf(d.to) }))]
			: [m.balances_even()]),
		'',
		m.shared_spent({ amount: money(spent) }),
		...(detailed ? movements.map(({ date, text }) => `${fullDate(date)} · ${text}`) : [])
	].join('\n');
}
