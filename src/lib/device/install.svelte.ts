import { track } from '../stats/events';

/** The install prompt in Chrome and its relatives. Safari doesn't have it. */
interface InstallPrompt extends Event {
	prompt(): Promise<unknown>;
}

export const installed =
	matchMedia('(display-mode: standalone)').matches ||
	('standalone' in navigator && navigator.standalone === true);

/**
 * How it's installed where there's no button for it. `outside`: inside another app, like Instagram, it can't be.
 * Nothing if that browser can't do it at all.
 */
export type Way = 'ios' | 'firefox-android' | 'mac' | 'firefox-windows' | 'menu' | 'outside';

export function wayFor(agent: string, touchPoints: number): Way | undefined {
	const version = (name: string) => Number(agent.match(new RegExp(`${name}/(\\d+)`))?.[1] ?? 0);
	if (/Instagram|FBAN|FBAV|musical_ly|TikTok/.test(agent)) return 'outside';
	// The iPad introduces itself as a touch Mac.
	if (/iPhone|iPad|iPod/.test(agent) || (agent.includes('Macintosh') && touchPoints > 1)) return 'ios';
	if (agent.includes('Firefox/')) {
		if (agent.includes('Android')) return 'firefox-android';
		return agent.includes('Windows') && version('Firefox') >= 143 ? 'firefox-windows' : undefined;
	}
	if (agent.includes('Macintosh') && agent.includes('Safari/') && !/Chrome|Chromium|Edg/.test(agent))
		return version('Version') >= 17 ? 'mac' : undefined;
	return 'menu';
}
export const way = wayFor(navigator.userAgent, navigator.maxTouchPoints);
export const isIos = way === 'ios';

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

/** In the browser of a phone that can install it: that's where suggesting it is worth it. */
export const suggestInstall = () =>
	!installed && (way === 'ios' || way === 'firefox-android' || (install.available && matchMedia('(pointer: coarse)').matches));
