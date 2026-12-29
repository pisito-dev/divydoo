import { fly, slide } from 'svelte/transition';
import { prefersReducedMotion } from 'svelte/motion';
import { countFromZero } from './count.svelte.ts';

/** Lo que aparece o se va entre otras cosas, como una fila o una franja: se abre hueco o lo cierra. */
export const makeRoom = (row: Element, { still = false } = {}) =>
	slide(row, { duration: still || prefersReducedMotion.current ? 0 : 180 });

/** Lo que flota por encima: sube al llegar y baja al irse. */
export const float = (element: Element) => fly(element, { y: 24, duration: prefersReducedMotion.current ? 0 : 180 });

/** Lo recién apuntado, hasta que la lista lo enseña. */
let added = '';
export function markAdded(id: string) {
	added = id;
	countFromZero(id, `${id}:share`);
	// Por si no se vuelve a la lista: que no se mueva mucho después sin venir a cuento.
	setTimeout(() => added === id && (added = ''), 3000);
}
/** Al volver a la lista se pinta entera de nuevo: solo se mueve la fila recién apuntada. */
export const arrive = (id: string) => (row: HTMLElement) => {
	if (id !== added) return;
	added = '';
	if (prefersReducedMotion.current) return;
	// Un momento después de que entre la pantalla, o no daría tiempo a verlo.
	row.animate(
		{ height: ['0px', `${row.offsetHeight}px`], opacity: [0, 1], overflow: ['hidden', 'hidden'] },
		{ duration: 250, delay: 120, fill: 'backwards', easing: 'cubic-bezier(0.2, 0, 0, 1)' }
	);
};
