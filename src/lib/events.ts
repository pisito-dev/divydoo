import type { Catalog } from './category.ts';
import { send } from './umami.ts';
import { currentScreen } from './visits.ts';

/** Todo lo que se cuenta, con sus opciones. Nunca un nombre, un importe ni lo que alguien ha escrito. */
interface Events {
	/** Si la categoría que propone la app vale. `none`: no ha sabido cuál. */
	category: { result: 'guessed' | 'changed' | 'none' };
	'expense-added': { from: 'home' | 'group' };
	'invite-shared': { by: 'link' | 'qr' | 'email' };
	/** Solo lo dicen Chrome y derivados. */
	'app-installed': undefined;
	/** Cada vez que se abre desde su icono, y no en una pestaña. */
	'app-opened': undefined;
	'search-used': undefined;
}

export function track<Name extends keyof Events>(name: Name, ...[data]: Events[Name] extends undefined ? [] : [Events[Name]]) {
	send('event', { url: currentScreen(), title: '', name, ...(data ? { data } : {}) });
}

/** `chosen`: la elegida a mano, o vacío si se ha dejado la que salía. */
export function categoryResult(catalog: Pick<Catalog, 'guess'>, title: string, chosen: string): Events['category']['result'] {
	const { id } = catalog.guess(title);
	if (chosen && chosen !== id) return 'changed';
	return id === 'other' ? 'none' : 'guessed';
}
