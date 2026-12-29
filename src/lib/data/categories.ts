import type { CustomCategory, Group } from '../db';
import { nameKey } from '../category';
import { db, childOf } from './base';

export type CategoryInput = Pick<CustomCategory, 'name' | 'icon' | 'color'>;

export const addCategory = (group: Group, input: CategoryInput) =>
	db.categories.add({ ...input, ...childOf(group) });

/**
 * Si es de otro grupo, la copia a este para que la vean todos, y a partir de ahí no tienen nada
 * que ver: cambiar o borrar una no toca la otra. Devuelve el id que vale en este grupo.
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
 * Borra la categoría y, si se pide, pasa esos gastos a otra. Los demás que la tuvieran no
 * se tocan: al no encontrarla, vuelven a la automática.
 */
export const deleteCategory = (id: string, move?: { expenses: string[]; to: string }) =>
	db.transaction('rw', db.categories, db.expenses, async () => {
		if (move) await db.expenses.where('id').anyOf(move.expenses).modify({ category: move.to });
		await db.categories.delete(id);
	});
