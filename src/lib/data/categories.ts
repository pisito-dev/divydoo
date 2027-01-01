import type { CustomCategory, Group } from '../db';
import { nameKey } from '../expenses/category';
import { db, childOf } from './base';

export type CategoryInput = Pick<CustomCategory, 'name' | 'icon' | 'color'>;

export const addCategory = (group: Group, input: CategoryInput) =>
	db.categories.add({ ...input, ...childOf(group) });

/**
 * If it's from another group, copies it to this one so that everyone sees it, and from then on they're unrelated:
 * changing or deleting one doesn't touch the other. Returns the id that's valid in this group.
 */
export const adoptCategory = (group: Group, id: string) =>
	db.transaction('rw', db.categories, async () => {
		const category = await db.categories.get(id);
		if (!category || category.groupId === group.id) return id;
		const mine = await db.categories.where({ groupId: group.id }).toArray();
		const same = mine.find(({ name }) => nameKey(name) === nameKey(category.name));
		if (same) return same.id;
		const { name, icon, color = 'violet' } = category;
		return addCategory(group, { name, icon, color });
	});

export const updateCategory = (id: string, input: CategoryInput) => db.categories.update(id, { ...input });

/**
 * Deletes the category and, if asked to, moves those expenses to another. Any others that had it aren't touched:
 * when it can't be found, they go back to the automatic one.
 */
export const deleteCategory = (id: string, move?: { expenses: string[]; to: string }) =>
	db.transaction('rw', db.categories, db.expenses, async () => {
		if (move) await db.expenses.where('id').anyOf(move.expenses).modify({ category: move.to });
		await db.categories.delete(id);
	});
