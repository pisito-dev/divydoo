/**
 * Despedida de una ventana. La de verdad se quita al momento, para que lo de debajo se pueda tocar
 * ya; lo que se va apagando es una copia que ni se toca ni la leen los lectores de pantalla.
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
		// Lo escrito y lo elegido no se copian solos.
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
