import { perLanguage } from '../common/locale.svelte';
import { m } from '../paraglide/messages.js';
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

/** Stored on each device. app.html applies it before drawing, so that it doesn't flicker. */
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
