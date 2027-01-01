import { expect, it } from 'vitest';
import { createCatalog } from './category';
import { summarize } from './summary';

it('adds up by type and by person, and everything matches the total', () => {
	const { total, categories, people } = summarize(
		['ana', 'bea', 'carla'],
		[
			{ title: 'Cena', paidBy: 'ana', splits: { ana: 1000, bea: 1000 } },
			{ title: 'Taxi', paidBy: 'bea', splits: { ana: 300, bea: 300, carla: 300 } },
			{ title: 'Can Culleretes', category: 'food', paidBy: 'ana', splits: { carla: 1200 } }
		],
		createCatalog()
	);
	expect(total).toBe(4100);
	expect(categories.map(([category, amount]) => [category.id, amount])).toEqual([
		['food', 3200],
		['transport', 900]
	]);
	expect(people.get('ana')).toEqual({ paid: 3200, share: 1300 });
	expect(people.get('carla')).toEqual({ paid: 0, share: 1500 });
	const rows = [...people.values()];
	expect(rows.reduce((n, r) => n + r.paid, 0)).toBe(total);
	expect(rows.reduce((n, r) => n + r.share, 0)).toBe(total);
});
