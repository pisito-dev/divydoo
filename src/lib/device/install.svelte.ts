import { track } from '../stats/events';

/** The install prompt in Chrome and its relatives. Safari doesn't have it. */
interface InstallPrompt extends Event {
	prompt(): Promise<unknown>;
}

export const installed =
	matchMedia('(display-mode: standalone)').matches ||
	('standalone' in navigator && navigator.standalone === true);

/** On iPhone and iPad it can only be installed by hand. The iPad introduces itself as a touch Mac. */
export const isIos =
	/iPhone|iPad|iPod/.test(navigator.userAgent) ||
	(navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/** On desktop Firefox there's no way to install it. On Android there is, from the menu. */
export const unsupported =
	navigator.userAgent.includes('Firefox/') && !navigator.userAgent.includes('Android');

// app.html keeps the one arriving before this loads.
let deferred = $state.raw((window as { installPrompt?: InstallPrompt }).installPrompt);

// The browser fires it once, on load: it has to be kept for when the button is pressed.
window.addEventListener('beforeinstallprompt', (event) => {
	event.preventDefault();
	deferred = event as InstallPrompt;
});
window.addEventListener('appinstalled', () => {
	deferred = undefined;
	track('app-installed');
});

export const install = {
	get available() {
		return Boolean(deferred);
	},
	/** Opens the system dialog. Each prompt only works once. */
	async ask() {
		const prompt = deferred;
		deferred = undefined;
		await prompt?.prompt();
	}
};

/** In the browser of a phone that can install it: that's where explaining how is worth it. */
export const suggestInstall = () =>
	!installed && (isIos || (install.available && matchMedia('(pointer: coarse)').matches));
