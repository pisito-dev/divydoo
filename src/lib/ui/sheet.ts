import { isZoomed } from '../device/zoom';

/** On a phone, the dialogs with this class come up from the bottom (app.css). */
export const isSheet = (dialog: Element) => dialog.matches('.sheet') && matchMedia('(max-width: 34rem)').matches;

/** How far it has to be dragged to close, as a part of its height. */
const ENOUGH = 0.35;
/** Or how fast it has to be let go, in px per ms, even if it has barely moved. */
const FLICK = 0.5;
/** With the finger still for this long before letting go, in ms, its speed no longer counts. */
const STILL = 100;

/** Whether dragging down there does something else: move the cursor, or scroll back up. */
function isTaken(target: EventTarget | null, dialog: Element) {
	if (!(target instanceof Element) || target.closest('input:not([type="checkbox"], [type="radio"])')) return true;
	for (let element: Element | null = target; element && element !== dialog.parentElement; element = element.parentElement)
		if (element.scrollTop > 0) return true;
	return false;
}

/** Lets it be closed by dragging it down. `close` may refuse: then it goes back to its place. */
export function dragToClose(dialog: HTMLDialogElement, close: () => void) {
	/** Where the finger went down. Undefined if this gesture isn't for dragging. */
	let from: { x: number; y: number } | undefined;
	/** How it's going, once it's known to be a drag. */
	let drag: { moved: number; speed: number; time: number } | undefined;

	function start({ touches, target }: TouchEvent) {
		if (drag) return putBack();
		const [{ clientX: x, clientY: y }] = touches;
		from = touches.length === 1 && isSheet(dialog) && !isZoomed() && !isTaken(target, dialog) ? { x, y } : undefined;
	}

	function move(event: TouchEvent) {
		if (!from) return;
		const x = event.touches[0].clientX - from.x;
		const y = event.touches[0].clientY - from.y;
		// It's decided on the first move: once the browser starts scrolling, it can't be stopped.
		if (!drag && (!event.cancelable || y <= Math.abs(x))) return void (from = undefined);
		event.preventDefault();
		const before = drag ?? { moved: 0, time: event.timeStamp };
		const moved = Math.max(0, y);
		drag = { moved, time: event.timeStamp, speed: (moved - before.moved) / Math.max(1, event.timeStamp - before.time) };
		dialog.style.transform = `translateY(${moved}px)`;
	}

	function end({ timeStamp }: TouchEvent) {
		if (!drag) return;
		const flicked = drag.speed > FLICK && timeStamp - drag.time < STILL;
		if (!flicked && drag.moved < dialog.offsetHeight * ENOUGH) return putBack();
		from = drag = undefined;
		close();
		requestAnimationFrame(() => dialog.isConnected && putBack());
	}

	function putBack() {
		from = drag = undefined;
		const { transform } = dialog.style;
		dialog.style.transform = '';
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		dialog.animate({ transform: [transform, 'none'] }, { duration: 200, easing: 'ease-out' });
	}

	dialog.addEventListener('touchstart', start, { passive: true });
	dialog.addEventListener('touchmove', move, { passive: false });
	dialog.addEventListener('touchend', end);
	dialog.addEventListener('touchcancel', () => drag && putBack());
}
