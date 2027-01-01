import { createCatalog, type Category } from '../expenses/category';
import type { Group } from '../db';
import { perLanguage } from '../common/locale.svelte';

export type Look = Pick<Category, 'icon' | 'color'>;

const common = perLanguage(() => createCatalog());

/** A group's icon and color: the chosen ones or, failing that, those of the category its name suggests. */
export function groupLook({ name, icon, color }: Pick<Group, 'name' | 'icon' | 'color'>): Look {
	const guess = common().guess(name);
	const fallback: Look = guess.id === 'other' ? { icon: 'users', color: 'violet' } : guess;
	return { icon: icon ?? fallback.icon, color: color ?? fallback.color };
}
