import { fadeOut } from './leaving-dialog';

/**
 * Abre la ventana y deja cerrarla tocando fuera, que es lo mismo que pulsar Escape: quien no
 * quiera cerrarse, que lo pare en `oncancel`. (`closedby` lo hace solo, pero no en todos los móviles.)
 */
export function modal(dialog: HTMLDialogElement) {
	dialog.showModal();
	// Lo de fuera también cuenta como la ventana: se distingue por dónde se ha tocado.
	const isOutside = ({ target, clientX: x, clientY: y }: MouseEvent) => {
		if (target !== dialog) return false;
		const box = dialog.getBoundingClientRect();
		return x < box.left || x > box.right || y < box.top || y > box.bottom;
	};
	// Tiene que empezar y acabar fuera: al seleccionar un texto es fácil soltar más allá del borde.
	let started = false;
	const down = (event: PointerEvent) => (started = isOutside(event));
	const click = (event: MouseEvent) => {
		if (!started || !isOutside(event)) return;
		dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
	};
	/**
	 * No se deja que la cierre el navegador: la quita al momento y avisa después, así que se vería
	 * irse, volver y desvanecerse. Se avisa ya, y quien la abrió la quita mientras aún está a la vista.
	 */
	const cancel = (event: Event) => {
		event.preventDefault();
		dialog.dispatchEvent(new Event('close'));
	};
	/** Por dónde iba cada lista de dentro: al cerrarse ya no se puede preguntar. */
	const scrolled = new Map<Element, number>();
	const scroll = ({ target }: Event) => target instanceof Element && scrolled.set(target, target.scrollTop);
	dialog.addEventListener('scroll', scroll, true);
	dialog.addEventListener('pointerdown', down);
	dialog.addEventListener('click', click);
	dialog.addEventListener('cancel', cancel);
	return () => {
		fadeOut(dialog, scrolled);
		dialog.removeEventListener('pointerdown', down);
		dialog.removeEventListener('click', click);
		dialog.removeEventListener('cancel', cancel);
	};
}
