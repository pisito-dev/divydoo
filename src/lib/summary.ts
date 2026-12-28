import { totalOf, type Spent } from './balances';
import type { Catalog, Category } from './category';

export interface Summary {
	total: number;
	/** De más a menos. */
	categories: [Category, number][];
	/** Lo que ha adelantado cada persona y lo que le toca. No cuenta los pagos entre personas. */
	people: Map<string, { paid: number; share: number }>;
}

export function summarize(
	personIds: string[],
	expenses: (Spent & { title: string; category?: string })[],
	catalog: Catalog
): Summary {
	const categories = new Map<Category, number>();
	const people = new Map(personIds.map((id) => [id, { paid: 0, share: 0 }]));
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
