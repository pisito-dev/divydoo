import { createCatalog, type Category } from './category';
import type { Group } from './db';
import { perLanguage } from './locale.svelte';

export type Look = Pick<Category, 'icon' | 'color'>;

const common = perLanguage(() => createCatalog());

/** Icono y color de un grupo: los elegidos o, si no, los de la categoría que sugiere su nombre. */
export function groupLook({ name, icon, color }: Pick<Group, 'name' | 'icon' | 'color'>): Look {
	const guess = common().guess(name);
	const fallback: Look = guess.id === 'other' ? { icon: 'users', color: 'violet' } : guess;
	return { icon: icon ?? fallback.icon, color: color ?? fallback.color };
}
