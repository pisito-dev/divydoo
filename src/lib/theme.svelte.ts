import { perLanguage } from './locale.svelte';
import { m } from './paraglide/messages.js';
import { stored } from './stored';

export type Theme = 'auto' | 'light' | 'dark';

export const themes = perLanguage((): [Theme, string][] => [
	['auto', m.theme_auto()],
	['light', m.theme_light()],
	['dark', m.theme_dark()]
]);

function read(): Theme {
	const saved = stored.get('theme');
	return saved === 'light' || saved === 'dark' ? saved : 'auto';
}

let current = $state<Theme>(read());

/** Se guarda en cada dispositivo. app.html lo aplica antes de pintar, para que no parpadee. */
export const theme = {
	get current() {
		return current;
	},
	set current(value: Theme) {
		current = value;
		stored.set('theme', value);
		window.applyTheme(value);
	}
};
