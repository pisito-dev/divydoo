import type { onNavigate } from '$app/navigation';

type OnNavigate = Parameters<Parameters<typeof onNavigate>[0]>[0];

const EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A group's tabs are the same screen. */
const withoutTab = ({ pathname }: URL) => pathname.replace(/^(\/groups\/[^/]+)\/(balances|settings)$/, '$1');
/** A year is above its expenses: their address has one part more. */
const depth = (url: URL) => withoutTab(url).replace('/years/', '/').split('/').filter(Boolean).length + Number(url.searchParams.has('search'));

/** What changes without leaving the screen: just a fade. */
function fadeIn(selector: string) {
	document.querySelector(selector)?.animate({ opacity: [0.3, 1] }, { duration: 120, easing: EASING });
}
/** For browsers that can't blend screens: at least the new one comes in the same way. */
function slideIn(selector: string) {
	const screen = document.querySelector(selector);
	if (!screen) return;
	screen.animate({ opacity: [0, 1] }, { duration: 180 });
	screen.animate({ transform: ['translateX(2.5rem)', 'none'] }, { duration: 250, easing: EASING });
}

/** The data arrives an instant after the screen: it waits until it stops changing, within reason. */
const settled = () =>
	new Promise<void>((resolve) => {
		const finish = () => {
			observer.disconnect();
			clearTimeout(quiet);
			clearTimeout(limit);
			resolve();
		};
		let quiet = setTimeout(finish, 20);
		const limit = setTimeout(finish, 100);
		const observer = new MutationObserver(() => {
			clearTimeout(quiet);
			quiet = setTimeout(finish, 20);
		});
		observer.observe(document.body, { childList: true, subtree: true });
	});

/** How one screen gives way to another. For `onNavigate`. */
export function changeScreen(navigation: OnNavigate) {
	const { from, to } = navigation;
	if (!from || !to || reduced()) return;
	// Searching shares the same address, but it's another screen. Tabs aren't.
	const screenOf = (url: URL) => withoutTab(url) + url.searchParams.has('search');
	if (screenOf(from.url) === screenOf(to.url)) return () => fadeIn('.appear');
	// With the phone's gesture the screen already comes sliding. If the browser doesn't say, it's assumed so on touch ones.
	if (navigation.type === 'popstate') {
		const swiped = navigation.event.hasUAVisualTransition ?? matchMedia('(pointer: coarse)').matches;
		if (swiped) return;
	}
	if (!document.startViewTransition) return () => slideIn('main');

	document.documentElement.classList.toggle('back', depth(to.url) < depth(from.url));
	return new Promise<void>((resolve) => {
		const transition = document.startViewTransition(async () => {
			resolve();
			// Going somewhere else before it arrives isn't a failure either.
			await navigation.complete.catch(() => {});
			await settled();
		});
		// It's cut short if the screen changes again before it ends: that's not a failure.
		transition.ready.catch(() => {});
	});
}

/** The logo in app.html fades into the app, which is already below. */
export function reveal() {
	const cover = document.getElementById('starting');
	if (!cover || cover.hidden || cover.getAnimations().length) return;
	if (reduced()) return void (cover.hidden = true);
	// With `forwards` it stays invisible until hidden: otherwise it would show again for an instant.
	const leaving = cover.animate({ opacity: [1, 0] }, { duration: 300, easing: 'ease-out', fill: 'forwards' });
	leaving.onfinish = () => {
		cover.hidden = true;
		leaving.cancel();
	};
}

/** Reloads the app with the logo in sight from start to end: it appears here and the new page already starts with it. */
export async function reload() {
	const cover = document.getElementById('starting');
	if (cover) {
		// The logo appears along with the background, not with its own animation: it has to be fully there by the reload.
		document.documentElement.toggleAttribute('data-reloading', true);
		cover.hidden = false;
		// Above any open dialogs too, which are on a layer of their own.
		cover.popover = 'manual';
		cover.showPopover?.();
		if (!reduced()) await cover.animate({ opacity: [0, 1] }, { duration: 250, easing: 'ease-out' }).finished;
	}
	try {
		sessionStorage.setItem('reloading', '1');
	} catch {
		// Without this, the logo slowly fades in again.
	}
	location.reload();
}
