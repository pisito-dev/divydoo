import { fly, slide } from 'svelte/transition';
import { prefersReducedMotion } from 'svelte/motion';
import { countFromZero } from './count.svelte';

/** What appears or goes away among other things, like a row or a banner: it opens up its space or closes it. */
export const makeRoom = (row: Element, { still = false } = {}) =>
	slide(row, { duration: still || prefersReducedMotion.current ? 0 : 180 });

/** What floats on top: rises on arrival and drops on leaving. */
export const float = (element: Element) => fly(element, { y: 24, duration: prefersReducedMotion.current ? 0 : 180 });

/** What was just added, until the list shows it. */
let added = '';
export function markAdded(id: string) {
	added = id;
	countFromZero(id, `${id}:share`);
	// In case the list isn't visited: it shouldn't move much later for no reason.
	setTimeout(() => added === id && (added = ''), 3000);
}
/** Going back to the list draws it all again: only the row just added moves. */
export const arrive = (id: string) => (row: HTMLElement) => {
	if (id !== added) return;
	added = '';
	if (prefersReducedMotion.current) return;
	// A moment after the screen comes in, or there'd be no time to see it.
	row.animate(
		{ height: ['0px', `${row.offsetHeight}px`], opacity: [0, 1], overflow: ['hidden', 'hidden'] },
		{ duration: 250, delay: 120, fill: 'backwards', easing: 'cubic-bezier(0.2, 0, 0, 1)' }
	);
};
