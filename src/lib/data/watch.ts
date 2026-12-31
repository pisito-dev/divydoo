/** Lecturas en vivo: se repiten solas cuando cambia algo. */
import { locale } from '../locale.svelte';
import { liveQuery } from 'dexie';
import { getTiedRealmId } from 'dexie-cloud-addon';
import type { CustomCategory, Expense, Group, Payment, Person } from '../db';
import { nameKey } from '../category';
import { groupBy } from '../group-by';
import { hasHistory } from '../people';
import { db } from './base';
import { historyOf, readable, withCurrency } from './entries';
import { type Member, membersOf, withLeavers, leftGroups, setLeftGroups, leaving } from './members';

const byArrival = (a: Person, b: Person) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1);

/** Todos los grupos con lo necesario para enseñar el saldo de cada uno en la portada. */
export const watchGroups = () =>
	liveQuery(async () => {
		const [groups, everyone, allExpenses, allPayments] = await Promise.all([
			db.groups.toArray(),
			db.people.toArray(),
			db.expenses.toArray(),
			db.payments.toArray()
		]);
		const { expenses, payments } = readable({ expenses: allExpenses, payments: allPayments });
		const left = leftGroups();
		const pending = left.filter((id) => groups.some((group) => group.id === id));
		if (pending.length < left.length) setLeftGroups(pending);
		const here = ({ groupId }: { groupId: string }) => groupId;
		const [peopleOf, expensesOf, paymentsOf] = [groupBy(everyone, here), groupBy(expenses, here), groupBy(payments, here)];
		const visible = [];
		for (const group of groups) {
			const members = await membersOf(group);
			if (leaving(group, members)) continue;
			const history = { expenses: expensesOf.get(group.id) ?? [], payments: paymentsOf.get(group.id) ?? [] };
			const people = withLeavers(peopleOf.get(group.id) ?? [], members).sort(byArrival);
			visible.push({ group: withCurrency(group, history), people, ...history });
		}
		return visible.sort((a, b) => b.group.createdAt - a.group.createdAt);
	});

interface GroupContents {
	group?: Group;
	people: Person[];
	expenses: Expense[];
	payments: Payment[];
	categories: CustomCategory[];
	members?: Member[];
}

export const watchGroup = (groupId: string) =>
	liveQuery(async (): Promise<GroupContents> => {
		const [group, people, history, categories] = await Promise.all([
			db.groups.get(groupId),
			db.people.where({ groupId }).toArray(),
			historyOf(groupId),
			db.categories.where({ groupId }).sortBy('createdAt')
		]);
		const members = group ? await membersOf(group) : [];
		if (group && leaving(group, members)) return { people: [], expenses: [], payments: [], categories: [] };
		people.sort(byArrival);
		// A quien se quitó sin nada apuntado no hace falta enseñarlo.
		const seen = people.filter((p) => !p.leftAt || hasHistory(p.id, history.expenses, history.payments));
		return { group: group && withCurrency(group, history), people: withLeavers(seen, members), ...history, categories, members };
	});

/** Los cambios de ese día. Si no hay, los del más cercano de antes; si tampoco, el primero que haya. */
export const watchRates = (date: string) =>
	liveQuery(
		async () =>
			(await db.rates.where('id').between('2', date, true, true).last()) ??
			(await db.rates.where('id').between(date, '3').first())
	);

/** Cambios guardados en este móvil que el servidor todavía no ha confirmado. */
export const watchPending = () =>
	liveQuery(async () => {
		const queues = db.tables.filter((table) => table.name.endsWith('_mutations'));
		const counts = await Promise.all(queues.map((table) => table.count()));
		return counts.reduce((sum, n) => sum + n, 0);
	});

/** Las de tus demás grupos, las haya creado quien sea. De las que se llaman igual, la más nueva. */
export const watchOtherCategories = (groupId: string) =>
	liveQuery(async () => {
		const others = await db.categories.where('groupId').notEqual(groupId).sortBy('createdAt');
		return [...new Map(others.map((category) => [nameKey(category.name), category])).values()].sort((a, b) =>
			a.name.localeCompare(b.name, locale())
		);
	});

export const watchMembers = (groupId: string) =>
	liveQuery(() => db.members.where({ realmId: getTiedRealmId(groupId) }).toArray());

/** Si no hay ningún grupo aquí. Al eliminar una cuenta, a sus otros dispositivos se les van todos. */
export const watchEmpty = () => liveQuery(async () => !(await db.groups.count()));
