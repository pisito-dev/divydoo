/**
 * A dialog's farewell. The real one goes away at once, so that what's below can be tapped right then; what fades
 * out is a copy that can't be tapped and that screen readers skip.
 */
export function fadeOut(dialog: HTMLDialogElement, scrolled: Map<Element, number>) {
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const copy = dialog.cloneNode(true) as HTMLDialogElement;
	const originals = [dialog, ...dialog.querySelectorAll('*')];
	const copies = [copy, ...copy.querySelectorAll('*')];
	const veil = document.createElement('div');
	veil.className = 'leaving-veil';
	copy.classList.add('leaving');
	copy.setAttribute('open', '');
	for (const element of [veil, copy]) {
		element.inert = true;
		element.ariaHidden = 'true';
	}
	copies.forEach((element, i) => {
		element.removeAttribute('id');
		element.removeAttribute('autofocus');
		// What's typed and what's chosen don't get copied on their own.
		const original = originals[i];
		if (original instanceof HTMLInputElement || original instanceof HTMLSelectElement)
			(element as HTMLInputElement).value = original.value;
	});
	document.body.append(veil, copy);
	originals.forEach((original, i) => {
		const top = scrolled.get(original);
		if (top) copies[i].scrollTop = top;
	});
	const options = { duration: 130, easing: 'ease-in', fill: 'forwards' } as const;
	veil.animate({ opacity: [1, 0] }, options);
	copy.animate({ opacity: [1, 0], transform: ['none', 'translateY(0.5rem)'] }, options).onfinish = () => {
		veil.remove();
		copy.remove();
	};
}
