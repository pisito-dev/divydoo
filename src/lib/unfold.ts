/**
 * Que lo que se despliega dentro de una fila se abra poco a poco. Vale para todas a la vez: las
 * de <details> y las de un botón con aria-expanded. Lo que crece es el elemento que las contiene.
 */
export function animateUnfold(event: MouseEvent) {
	const trigger = (event.target as Element).closest<HTMLElement>('summary, button[aria-expanded]');
	const box = trigger?.parentElement;
	if (!box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const before = box.offsetHeight;
	// Aquí ya se ha abierto o cerrado, pero aún no se ha pintado.
	requestAnimationFrame(() => {
		const after = box.offsetHeight;
		if (after === before) return;
		box.animate(
			{ height: [`${before}px`, `${after}px`], overflow: ['hidden', 'hidden'] },
			{ duration: 150, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
		);
	});
}
