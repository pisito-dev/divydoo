import { tick } from 'svelte';
import { m } from '../paraglide/messages.js';

/** Moves the cursor to the first field with an error, once the screen has drawn it. */
export async function focusField(id: string) {
	await tick();
	document.getElementById(id)?.focus();
}

/**
 * To go to a screen that starts with typing. The iPhone only brings up the keyboard during the tap, and the field
 * doesn't exist yet: a fake one opens it, and it stays open when the real one takes the cursor.
 */
export function openKeyboard(event: MouseEvent, inputMode = 'decimal', label = m.amount_label()) {
	// These open it in another tab.
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	const input = document.createElement('input');
	input.inputMode = inputMode;
	input.autocomplete = 'off';
	input.tabIndex = -1;
	input.setAttribute('aria-label', label);
	// Fixed, so that it doesn't move the page, and with 16px text, so that the iPhone doesn't zoom in.
	input.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px;pointer-events:none';
	// SvelteKit drops the cursor when changing screens, and it would close.
	input.blur = () => {};
	const gone = () => input.remove();
	input.addEventListener('blur', gone, { once: true });
	document.body.append(input);
	input.focus({ preventScroll: true });
	// In case no amount arrives, as in an archived group.
	setTimeout(() => {
		input.removeEventListener('blur', gone); // removing it already drops the cursor
		gone();
	}, 3000);
}
