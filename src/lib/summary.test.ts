import { expect, it } from 'vitest';
import { summarize } from './summary';

it('suma por tipo y por persona, y todo cuadra con el total', () => {
	const { total, categories, people } = summarize(
		['ana', 'bea', 'carla'],
		[
			{ createdAt: 1, title: 'Cena', paidBy: 'ana', splits: { ana: 1000, bea: 1000 } },
			{ createdAt: 2, title: 'Taxi', paidBy: 'bea', splits: { ana: 300, bea: 300, carla: 300 } },
			{ createdAt: 3, title: 'Can Culleretes', category: 'food', paidBy: 'ana', splits: { carla: 1200 } }
		]
	);
	expect(total).toBe(4100);
	expect(categories).toEqual([
		['food', 3200],
		['transport', 900]
	]);
	expect(people.get('ana')).toEqual({ paid: 3200, share: 1300 });
	expect(people.get('carla')).toEqual({ paid: 0, share: 1500 });
	const rows = [...people.values()];
	expect(rows.reduce((n, r) => n + r.paid, 0)).toBe(total);
	expect(rows.reduce((n, r) => n + r.share, 0)).toBe(total);
});
