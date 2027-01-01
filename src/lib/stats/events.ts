import type { Catalog } from '../expenses/category';
import { send } from './umami';
import { currentScreen } from './visits';

/** Everything that gets counted, with its options. Never a name, an amount or anything someone has written. */
interface Events {
	/** Whether the category the app suggests is right. `none`: it couldn't tell which. */
	category: { result: 'guessed' | 'changed' | 'none' };
	'expense-added': { from: 'home' | 'group' };
	'invite-shared': { by: 'link' | 'qr' | 'email' };
	/** Only Chrome and its relatives say so. */
	'app-installed': undefined;
	/** Every time it's opened from its icon, and not in a tab. */
	'app-opened': undefined;
	'search-used': undefined;
}

export function track<Name extends keyof Events>(name: Name, ...[data]: Events[Name] extends undefined ? [] : [Events[Name]]) {
	send('event', { url: currentScreen(), title: '', name, ...(data ? { data } : {}) });
}

/** `chosen`: the one picked by hand, or empty if the suggested one was left. */
export function categoryResult(catalog: Pick<Catalog, 'guess'>, title: string, chosen: string): Events['category']['result'] {
	const { id } = catalog.guess(title);
	if (chosen && chosen !== id) return 'changed';
	return id === 'other' ? 'none' : 'guessed';
}
