import { isZoomed } from './zoom';

/** On a phone, the dialogs with this class come up from the bottom (app.css). */
export const isSheet = (dialog: Element) => dialog.matches('.sheet') && matchMedia('(max-width: 34rem)').matches;

/** How fast it has to be let go to close, in px per ms, even if it has barely moved. */
const FLICK = 0.5;

/** Whether dragging down there does something else: move the cursor, or scroll back up. */
function isTaken(target: EventTarget | null, dialog: Element) {
	if (!(target instanceof Element) || target.closest('input:not([type="checkbox"], [type="radio"])')) return true;
	for (let element: Element | null = target; element; element = element === dialog ? null : element.parentElement) if (element.scrollTop > 0) return true;
	return false;
}

/** Lets it be closed by dragging it down. `close` may refuse: then it goes back to its place. */
export function dragToClose(dialog: HTMLDialogElement, close: () => void) {
	/** Where the finger went down. Undefined if this gesture isn't for dragging. */
	let from: { x: number; y: number } | undefined;
	let dragging = false;
	let moved = 0;
	let last = { time: 0, speed: 0 };

	const start = (event: TouchEvent) => {
		if (dragging) return back();
		const { clientX: x, clientY: y } = event.touches[0];
		from = event.touches.length === 1 && isSheet(dialog) && !isZoomed() && !isTaken(event.target, dialog) ? { x, y } : undefined;
	};
	const move = (event: TouchEvent) => {
		if (!from) return;
		const { clientX: x, clientY: y } = event.touches[0];
		if (!dragging) {
			// It's decided on the first move: once the browser starts scrolling, it can't be stopped.
			if (!event.cancelable || y - from.y <= Math.abs(x - from.x)) return void (from = undefined);
			dragging = true;
			moved = 0;
			last = { time: event.timeStamp, speed: 0 };
		}
		event.preventDefault();
		const now = Math.max(0, y - from.y);
		last = { time: event.timeStamp, speed: (now - moved) / Math.max(1, event.timeStamp - last.time) };
		moved = now;
		dialog.style.transform = `translateY(${moved}px)`;
	};
	const end = (event: TouchEvent) => {
		if (!dragging) return;
		const still = event.timeStamp - last.time > 100;
		if (moved > dialog.offsetHeight * 0.35 || (!still && last.speed > FLICK)) {
			dragging = false;
			from = undefined;
			close();
			requestAnimationFrame(() => dialog.isConnected && back());
		} else back();
	};
	const back = () => {
		dragging = false;
		from = undefined;
		const { transform } = dialog.style;
		dialog.style.transform = '';
		if (!matchMedia('(prefers-reduced-motion: reduce)').matches) dialog.animate({ transform: [transform, 'none'] }, { duration: 200, easing: 'ease-out' });
	};

	dialog.addEventListener('touchstart', start, { passive: true });
	dialog.addEventListener('touchmove', move, { passive: false });
	dialog.addEventListener('touchend', end);
	dialog.addEventListener('touchcancel', () => dragging && back());
}
