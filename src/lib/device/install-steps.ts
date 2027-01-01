import { m } from '../paraglide/messages.js';
import type { AnyIcon } from '../ui/icons';
import type { Way } from './install.svelte';

interface Step {
	text: string;
	hint?: string;
	/** The one to look for on the screen. */
	icon?: AnyIcon;
}

/** What to do in each browser to install the app by hand. */
export function stepsFor(way: Way): Step[] {
	return {
		ios: () => [
			{ text: m.home_screen_share(), hint: m.install_ios_share_hint(), icon: 'share' as const },
			{ text: m.home_screen_add(), hint: m.install_ios_add_hint(), icon: 'plus' as const }
		],
		'firefox-android': () => [{ text: m.install_firefox_menu() }, { text: m.install_firefox_add(), hint: m.install_firefox_add_hint() }],
		mac: () => [{ text: m.install_mac_file() }, { text: m.install_mac_dock() }],
		'firefox-windows': () => [{ text: m.install_windows(), hint: m.install_windows_hint() }],
		menu: () => [{ text: m.install_menu() }],
		outside: () => [{ text: m.install_outside() }]
	}[way]();
}
