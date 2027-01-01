/** The sample group people see before signing in: a dinner one of them paid and the petrol the other did. */
import type { Expense, Group, Person } from '#lib/db.ts';
import { computeBalances, simplifyDebts } from '#lib/money/balances.ts';
import { today } from '#lib/common/dates.ts';
import { m } from '#lib/paraglide/messages.js';

export function demoGroup() {
	const group: Group = { id: 'demo', name: m.welcome_demo_group(), currency: 'EUR', icon: 'travel', color: 'teal', createdAt: 0 };
	const me: Person = { id: '1', name: m.welcome_demo_me(), groupId: group.id, createdAt: 0 };
	const other: Person = { id: '2', name: m.welcome_demo_other(), groupId: group.id, createdAt: 1 };
	const expense = (id: string, title: string, paidBy: string, each: number, createdAt: number): Expense => ({
		id,
		title,
		paidBy,
		createdAt,
		groupId: group.id,
		currency: group.currency,
		splits: { [me.id]: each, [other.id]: each },
		splitMode: 'equal',
		date: today()
	});
	const dinner = expense('a', m.welcome_demo_dinner(), me.id, 3200, 2);
	const petrol = expense('b', m.welcome_demo_fuel(), other.id, 1200, 1);
	const balances = computeBalances([me.id, other.id], [dinner, petrol], []);
	return {
		group,
		me,
		other,
		dinner,
		petrol,
		/** What the other one owes me. */
		owed: balances.get(me.id) ?? 0,
		debts: simplifyDebts(balances),
		nameOf: (id: string) => (id === me.id ? me.name : other.name)
	};
}
