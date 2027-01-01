import type { Expense, Group } from '../db';
import { stored } from '../device/stored';

const KEY = 'last-group';

/** The last one an expense was added to from this phone. Going in to look doesn't count. */
export function rememberGroup(id: string) {
	stored.set(KEY, id);
}

/** The one preselected when adding an expense from the home screen. With none remembered, the most active. */
export function suggestedGroup<T extends { group: Group; expenses: Expense[] }>(open: T[]): T | undefined {
	const remembered = stored.get(KEY);
	const latest = ({ expenses }: T) => Math.max(0, ...expenses.map((e) => e.createdAt));
	return open.find(({ group }) => group.id === remembered) ?? [...open].sort((a, b) => latest(b) - latest(a))[0];
}
