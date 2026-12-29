import { tick } from 'svelte';

/** Lleva el cursor al primer campo con error, cuando la pantalla ya lo ha pintado. */
export async function focusField(id: string) {
	await tick();
	document.getElementById(id)?.focus();
}

/**
 * Para ir a una pantalla que empieza escribiendo. El iPhone solo saca el teclado durante
 * el toque, y el campo todavía no existe: se abre con uno de mentira, y se queda abierto cuando el
 * de verdad le quita el cursor.
 */
export function openKeyboard(event: MouseEvent, inputMode = 'decimal', label = 'Importe') {
	// Con esto se abre en otra pestaña.
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	const input = document.createElement('input');
	input.inputMode = inputMode;
	input.autocomplete = 'off';
	input.tabIndex = -1;
	input.setAttribute('aria-label', label);
	// Fijo, para que no mueva la página, y con letra de 16px, para que el iPhone no haga zoom.
	input.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px;pointer-events:none';
	// SvelteKit quita el cursor al cambiar de pantalla, y se cerraría.
	input.blur = () => {};
	const gone = () => input.remove();
	input.addEventListener('blur', gone, { once: true });
	document.body.append(input);
	input.focus({ preventScroll: true });
	// Por si no llega ningún importe, como en un grupo archivado.
	setTimeout(() => {
		input.removeEventListener('blur', gone); // quitarlo ya le quita el cursor
		gone();
	}, 3000);
}
