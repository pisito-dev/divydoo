import { expect, it } from 'vitest';
import { createCatalog } from './category.ts';
import { categoryResult } from './events.ts';

it('sabe si la categoría propuesta vale', () => {
	const catalog = createCatalog();
	const taxi = catalog.guess('taxi').id;
	expect(taxi).not.toBe('other');
	expect(categoryResult(catalog, 'taxi', '')).toBe('guessed');
	expect(categoryResult(catalog, 'taxi', taxi)).toBe('guessed');
	expect(categoryResult(catalog, 'taxi', 'other')).toBe('changed');
	expect(categoryResult(catalog, 'xyz', '')).toBe('none');
	expect(categoryResult(catalog, 'xyz', taxi)).toBe('changed');
});
