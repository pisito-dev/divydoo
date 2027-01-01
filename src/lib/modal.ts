import { fadeOut } from './leaving-dialog';
import { dragToClose } from './sheet';

/** On closing, the keyboard carries on from whatever opened it, if nobody has moved the focus elsewhere. */
function giveBack(opener: Element | null) {
	requestAnimationFrame(() => {
		if (document.activeElement !== document.body || !(opener instanceof HTMLElement) || !opener.isConnected) return;
		// On a phone, going back to a field would bring up the keyboard for no reason.
		if (opener.matches('a, button, summary') || matchMedia('(pointer: fine)').matches) opener.focus({ preventScroll: true });
	});
}

/**
 * Opens the dialog and lets it be closed by tapping outside, which is the same as pressing Escape: whoever doesn't
 * want it closed should stop it in `oncancel`. (`closedby` does it on its own, but not on every phone.)
 */
export function modal(dialog: HTMLDialogElement) {
	const opener = document.activeElement;
	dialog.showModal();
	// What's outside also counts as the dialog: where it was tapped tells them apart.
	const isOutside = ({ target, clientX: x, clientY: y }: MouseEvent) => {
		if (target !== dialog) return false;
		const box = dialog.getBoundingClientRect();
		return x < box.left || x > box.right || y < box.top || y > box.bottom;
	};
	// It has to start and end outside: when selecting text it's easy to let go past the edge.
	let started = false;
	const down = (event: PointerEvent) => (started = isOutside(event));
	const ask = () => dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
	const click = (event: MouseEvent) => {
		if (started && isOutside(event)) ask();
	};
	dragToClose(dialog, ask);
	/**
	 * The browser isn't allowed to close it: it removes it at once and tells afterwards, so it would be seen
	 * leaving, coming back and fading. It's told now, and whoever opened it removes it while it's still in sight.
	 */
	const cancel = (event: Event) => {
		event.preventDefault();
		dialog.dispatchEvent(new Event('close'));
	};
	/** How far each inner list was scrolled: once closed there's no asking. */
	const scrolled = new Map<Element, number>();
	const scroll = ({ target }: Event) => target instanceof Element && scrolled.set(target, target.scrollTop);
	dialog.addEventListener('scroll', scroll, true);
	dialog.addEventListener('pointerdown', down);
	dialog.addEventListener('click', click);
	dialog.addEventListener('cancel', cancel);
	return () => {
		fadeOut(dialog, scrolled);
		giveBack(opener);
		dialog.removeEventListener('pointerdown', down);
		dialog.removeEventListener('click', click);
		dialog.removeEventListener('cancel', cancel);
	};
}
