import { tick } from 'svelte';

/** Lleva el cursor al primer campo con error, cuando la pantalla ya lo ha pintado. */
export async function focusField(id: string) {
	await tick();
	document.getElementById(id)?.focus();
}
