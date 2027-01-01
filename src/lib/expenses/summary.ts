import { totalOf, type Spent } from '../money/balances';
import type { Catalog, Category } from './category';

/** What someone has put in and what their share is. */
export interface Spending {
	paid: number;
	share: number;
}

export interface Summary {
	total: number;
	/** From most to least. */
	categories: [Category, number][];
	/** By person id. Payments between people don't count. */
	people: Map<string, Spending>;
}

export function summarize(
	personIds: string[],
	expenses: (Spent & { title: string; category?: string })[],
	catalog: Catalog
): Summary {
	const categories = new Map<Category, number>();
	const people = new Map<string, Spending>(personIds.map((id) => [id, { paid: 0, share: 0 }]));
	const row = (id: string) => {
		const found = people.get(id) ?? { paid: 0, share: 0 };
		people.set(id, found);
		return found;
	};
	let total = 0;
	for (const expense of expenses) {
		const amount = totalOf(expense.splits);
		const category = catalog.of(expense);
		total += amount;
		categories.set(category, (categories.get(category) ?? 0) + amount);
		row(expense.paidBy).paid += amount;
		for (const [id, part] of Object.entries(expense.splits)) row(id).share += part;
	}
	return { total, categories: [...categories].sort((a, b) => b[1] - a[1]), people };
}
